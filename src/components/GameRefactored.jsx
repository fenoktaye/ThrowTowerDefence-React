import { useEffect, useRef, useState, useCallback } from 'react';
import Matter from 'matter-js';
import './Game.css';

// Utils
import { createGround, createCastle, createEnemy, createExplosionParticles, createDome } from '../utils/bodyFactory';
import { 
  setupVelocityLimiter, 
  setupCollisionHandlers, 
  setupEnemyMovement, 
  setupHealthBarRenderer,
  removeEnemy,
  spawnEnemy
} from '../utils/gameEvents';
import { 
  calculateDamage, 
  getDamageStyle, 
  createDamageIndicator,
  UPGRADE_COSTS,
  DEFAULT_UPGRADES,
  GAME_CONFIG
} from '../utils/gameHelpers';
import { useStageManager } from '../hooks/useStageManager';

const { Engine, Render, World, Runner, Mouse, MouseConstraint, Body, Vector } = Matter;

const Game = () => {
  // Refs
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const renderRef = useRef(null);
  const runnerRef = useRef(null);
  const mouseConstraintRef = useRef(null);
  const enemiesRef = useRef([]);
  const spawnIntervalRef = useRef(null);
  
  // Callback refs to avoid stale closures in event handlers
  const handlersRef = useRef({});

  // Stage manager
  const stageManager = useStageManager();

  // State
  const [coins, setCoins] = useState(0);
  const [gameState, setGameState] = useState('playing');
  const [castleHealth, setCastleHealth] = useState(100);
  const [upgrades, setUpgrades] = useState(DEFAULT_UPGRADES);
  const [damageIndicators, setDamageIndicators] = useState([]);
  const [domeVisible, setDomeVisible] = useState(false);
  const [cameraZoom, setCameraZoom] = useState(1);
  const domeRef = useRef(null);
  const gravity = 3;

  // Show damage indicator
  const showDamageIndicator = useCallback((x, y, damage, type = 'ground') => {
    const indicator = createDamageIndicator(x, y, damage, type);
    setDamageIndicators(prev => [...prev, indicator]);
    
    setTimeout(() => {
      setDamageIndicators(prev => prev.filter(ind => ind.id !== indicator.id));
    }, GAME_CONFIG.DAMAGE_INDICATOR_DURATION);
  }, []);

  // Create explosion effect
  const createExplosion = useCallback((x, y, color = '#FF0000') => {
    const engine = engineRef.current;
    if (!engine) return;

    const particles = createExplosionParticles(x, y, color);
    
    particles.forEach(({ body, velocity }) => {
      Body.setVelocity(body, velocity);
      World.add(engine.world, body);
      
      setTimeout(() => {
        World.remove(engine.world, body);
      }, GAME_CONFIG.EXPLOSION_DURATION);
    });
  }, []);

  // Defeat enemy - removes from world, adds coins, updates stage
  const defeatEnemy = useCallback((enemy, options = {}) => {
    const engine = engineRef.current;
    if (!engine || !enemy || enemy.isRemoved) return;
    
    const { withExplosion = true, withCoins = true } = options;
    
    if (withExplosion) {
      const color = enemy.render?.fillStyle || '#FF0000';
      createExplosion(enemy.position.x, enemy.position.y, color);
    }
    
    removeEnemy(engine, enemy, enemiesRef);
    
    if (withCoins) {
      setCoins(prev => prev + (enemy.coinReward || GAME_CONFIG.COIN_REWARD));
    }
    
    stageManager.onEnemyDefeated();
  }, [createExplosion, stageManager]);

  // Handle enemy ground collision
  const handleEnemyGroundHit = useCallback((enemy) => {
    const engine = engineRef.current;
    if (!engine || !enemy || enemy.isRemoved) return;

    const velocity = Vector.magnitude(enemy.velocity);
    enemy.isOnGround = true;
    enemy.handledOutBound = false; // Reset out-of-bounds flag

    // Flying enemies that hit ground after wing break
    if (enemy.isFlying === false && enemy.wasFlying) {
      enemy.isFlying = false;
    }

    if (velocity > GAME_CONFIG.VELOCITY_THRESHOLD) {
      const damage = calculateDamage(velocity, GAME_CONFIG.DAMAGE_MULTIPLIER);
      enemy.health -= damage;
      
      showDamageIndicator(enemy.position.x, enemy.position.y - 50, damage, 'ground');
      
      // Stun enemy briefly
      enemy.isStunned = true;
      Body.setVelocity(enemy, { x: 0, y: 0 });
      

      // Slow down based on damage - min speed is half of initial
      const healthPercent = enemy.health / (enemy.maxHealth || 100);
      const minSpeed = (enemy.initialSpeed || enemy.speed) * 0.5;
      const maxSpeed = enemy.initialSpeed || enemy.speed;
      const enemySpeedAfterDamage = minSpeed + (maxSpeed - minSpeed) * healthPercent;
      const stunDuration = GAME_CONFIG.STUN_DURATION * (1 - healthPercent); // Less health = longer stun
   
      
      
      if (enemy.health <= 0) {
        // Enemy dies
        defeatEnemy(enemy);
      } else {
        // Enemy survives - unstun after delay
        setTimeout(() => {
          if (enemy && !enemy.isRemoved && enemy.health > 0) {
            enemy.isStunned = false;
            Body.setVelocity(enemy, { x: enemySpeedAfterDamage, y: enemy.velocity.y/2 });
          }
        }, stunDuration);
        
        // Darken color based on damage
        const healthPercent = enemy.health / (enemy.maxHealth || 100);
        try {
          const colorStr = enemy.render.fillStyle;
          if (colorStr && colorStr.startsWith('#')) {
            const r = parseInt(colorStr.slice(1, 3), 16);
            const g = parseInt(colorStr.slice(3, 5), 16);
            const b = parseInt(colorStr.slice(5, 7), 16);
            enemy.render.fillStyle = `rgb(${Math.floor(r * healthPercent)}, ${Math.floor(g * healthPercent)}, ${Math.floor(b * healthPercent)})`;
          }
        } catch (e) {
          // Color parsing failed, ignore
        }
      }
    }
  }, [showDamageIndicator, defeatEnemy]);

  // Handle enemy castle collision
  const handleEnemyCastleHit = useCallback((enemy) => {
    const engine = engineRef.current;
    if (!engine || !enemy || enemy.isRemoved) return;

    const damage = enemy.damage || GAME_CONFIG.CASTLE_DAMAGE;
    
    showDamageIndicator(
      window.innerWidth - 150,
      window.innerHeight - 300,
      damage,
      'castle'
    );
    
    setCastleHealth(prev => Math.max(0, prev - damage));
    defeatEnemy(enemy, { withExplosion: false, withCoins: false });
  }, [showDamageIndicator, defeatEnemy]);

  // Handle enemy leaving ground
  const handleEnemyLeaveGround = useCallback((enemy) => {
    if (enemy && !enemy.isRemoved) {
      enemy.isOnGround = false;
      enemy.handledOutBound = false; // Reset when thrown
    }
  }, []);

  // Handle enemy going out of bounds
  const handleEnemyOutOfBounds = useCallback((enemy, below, left, right, top) => {
    const engine = engineRef.current;
    if (!engine || !enemy || enemy.isRemoved) return;
    
    // Skip if already handled this out-of-bounds event
    if (enemy.handledOutBound && !below) return;
    
    console.log('OutOfBounds position:', "Below:" + below, "Left:" + left, "Right:" + right, "Top:" + top );
  
    
    if (below) {
      console.log('[OutOfBounds - Below]', {
        enemyType: enemy.enemyType,
        position: { x: enemy.position.x.toFixed(0), y: enemy.position.y.toFixed(0) },
        bounds: { below, left, right, top },
        action: below ? 'defeat' : 'reposition'
      });

      defeatEnemy(enemy, { withExplosion: false, withCoins: false });
    } else if (top) {
      if (left) {
        Body.setPosition(enemy, { x: 50, y: enemy.position.y });
        Body.setVelocity(enemy, { x: enemy.initialSpeed || enemy.speed, y: enemy.velocity.y });
        enemy.handledOutBound = true;
        console.log('[OutOfBounds - Left]', {
          checked: enemy.handledOutBound,
          enemyType: enemy.enemyType,
          position: { x: enemy.position.x.toFixed(0), y: enemy.position.y.toFixed(0) },
          bounds: { below, left, right, top },
          action: below ? 'defeat' : 'reposition'
        });
      } else if (right) {
        Body.setPosition(enemy, { x: window.innerWidth - 50, y: enemy.position.y });
        Body.setVelocity(enemy, { x: -(enemy.initialSpeed || enemy.speed), y: enemy.velocity.y });
        enemy.handledOutBound = true;
        console.log('[OutOfBounds - Right]', {
          checked: enemy.handledOutBound,
          enemyType: enemy.enemyType,
          position: { x: enemy.position.x.toFixed(0), y: enemy.position.y.toFixed(0) },
          bounds: { below, left, right, top },
          action: below ? 'defeat' : 'reposition'
        });
      }
    }
  }, [defeatEnemy]);

  // Keep handlers ref updated - runs before physics setup due to effect order
  useEffect(() => {
    handlersRef.current = {
      onEnemyGroundHit: handleEnemyGroundHit,
      onEnemyCastleHit: handleEnemyCastleHit,
      onEnemyLeaveGround: handleEnemyLeaveGround,
      onEnemyOutOfBounds: handleEnemyOutOfBounds
    };
  }, [handleEnemyGroundHit, handleEnemyCastleHit, handleEnemyLeaveGround, handleEnemyOutOfBounds]);

  // Initialize stage on mount (only once)
  const stageInitializedRef = useRef(false);
  useEffect(() => {
    if (!stageInitializedRef.current) {
      stageInitializedRef.current = true;
      console.log('Initializing stage 1...');
      stageManager.initStage(1);
    }
  }, [stageManager.initStage]);

  // Initialize game engine
  useEffect(() => {
    if (!sceneRef.current) return;

    // Initialize handlers synchronously before anything else
    handlersRef.current = {
      onEnemyGroundHit: handleEnemyGroundHit,
      onEnemyCastleHit: handleEnemyCastleHit,
      onEnemyLeaveGround: handleEnemyLeaveGround
    };

    // Reset enemies array on mount (important for StrictMode)
    enemiesRef.current = [];

    // Create engine
    const engine = Engine.create({ gravity: { x: 0, y: gravity } });
    engineRef.current = engine;

    // Create renderer
    const render = Render.create({
      element: sceneRef.current,
      engine: engine,
      options: {
        width: window.innerWidth,
        height: window.innerHeight,
        wireframes: false,
        background: '#87CEEB'
      }
    });
    renderRef.current = render;

    // Create static bodies
    const ground = createGround();
    const { castle, leftTower, rightTower } = createCastle();
    
    // Create dome boundary
    const { domeBodies } = createDome(true); // visible for debugging
    domeRef.current = domeBodies;
    
    World.add(engine.world, [ground, castle, leftTower, rightTower, ...domeBodies]);

    // Setup mouse constraint
    const mouse = Mouse.create(render.canvas);
    const mouseConstraint = MouseConstraint.create(engine, {
      mouse: mouse,
      constraint: { stiffness: 1, render: { visible: true } }
    });
    render.mouse = mouse;
    mouseConstraintRef.current = mouseConstraint;
    World.add(engine.world, mouseConstraint);

    // Setup event handlers
    setupVelocityLimiter(mouseConstraint, gravity);
    setupCollisionHandlers(engine, {
      onEnemyGroundHit: (enemy) => handlersRef.current.onEnemyGroundHit?.(enemy),
      onEnemyCastleHit: (enemy) => handlersRef.current.onEnemyCastleHit?.(enemy),
      onEnemyLeaveGround: (enemy) => handlersRef.current.onEnemyLeaveGround?.(enemy)
    });
    setupEnemyMovement(engine, enemiesRef, mouseConstraintRef, 
      (enemy, below, left, right, top) => handlersRef.current.onEnemyOutOfBounds?.(enemy, below, left, right, top)
    );
    const cleanupHealthBar = setupHealthBarRenderer(render, enemiesRef, engineRef);

    // Run engine
    const runner = Runner.create();
    runnerRef.current = runner;
    Runner.run(runner, engine);
    Render.run(render);

    // Cleanup
    return () => {
      if (spawnIntervalRef.current) {
        clearInterval(spawnIntervalRef.current);
      }
      enemiesRef.current = [];
      cleanupHealthBar();
      Render.stop(render);
      Runner.stop(runner);
      World.clear(engine.world);
      Engine.clear(engine);
      render.canvas.remove();
      render.textures = {};
    };
  }, []); // Now we can remove the callback dependencies since we use refs

  // Spawning system based on stage
  useEffect(() => {
    if (gameState !== 'playing') return;
    if (stageManager.totalEnemies === 0) return; // Wait for stage to be initialized
    
    const engine = engineRef.current;
    if (!engine) return;

    console.log('Starting spawn system, total enemies:', stageManager.totalEnemies);

    // Clear any existing interval
    if (spawnIntervalRef.current) {
      clearInterval(spawnIntervalRef.current);
      spawnIntervalRef.current = null;
    }

    const spawnNext = () => {
      if (!stageManager.hasMoreEnemies()) {
        console.log('No more enemies to spawn');
        if (spawnIntervalRef.current) {
          clearInterval(spawnIntervalRef.current);
          spawnIntervalRef.current = null;
        }
        return;
      }

      const enemyType = stageManager.getNextEnemyType();
      if (enemyType) {
        spawnEnemy(engine, enemiesRef, createEnemy, enemyType);
        console.log('Spawned enemy type:', enemyType);
      }
    };

    // Initial spawn
    const initialTimeout = setTimeout(() => {
      spawnNext();
      
      // Continue spawning at interval
      const interval = stageManager.getSpawnInterval();
      console.log('Spawn interval:', interval);
      spawnIntervalRef.current = setInterval(() => {
        spawnNext();
      }, interval);
    }, GAME_CONFIG.INITIAL_SPAWN_DELAY);

    return () => {
      clearTimeout(initialTimeout);
      if (spawnIntervalRef.current) {
        clearInterval(spawnIntervalRef.current);
        spawnIntervalRef.current = null;
      }
    };
  }, [gameState, stageManager.totalEnemies, stageManager.stage]); // Depend on totalEnemies and stage

  // Stage complete check
  useEffect(() => {
    if (stageManager.stageState === 'complete') {
      setGameState('stageComplete');
    }
  }, [stageManager.stageState]);

  // Game over check
  useEffect(() => {
    if (castleHealth <= 0) {
      setGameState('gameover');
    }
  }, [castleHealth]);

  // Camera zoom effect
  useEffect(() => {
    const render = renderRef.current;
    if (!render) return;

    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    
    // When zoom < 1, we want to see MORE (zoom out)
    // viewWidth/Height increases as zoom decreases
    const viewWidth = screenWidth / cameraZoom;
    const viewHeight = screenHeight / cameraZoom;
    
    // Center the view on the castle area (bottom center of screen)
    const centerX = screenWidth / 2;
    const centerY = screenHeight - (viewHeight / 2); // Keep ground at bottom
    
    // Use Render.lookAt for proper zooming
    Render.lookAt(render, {
      min: { x: centerX - viewWidth / 2, y: centerY - viewHeight / 2 },
      max: { x: centerX + viewWidth / 2, y: centerY + viewHeight / 2 }
    });
  }, [cameraZoom]);

  // Toggle dome visibility
  const toggleDomeVisibility = useCallback(() => {
    const domeBodies = domeRef.current;
    if (!domeBodies) return;
    
    const newVisible = !domeVisible;
    setDomeVisible(newVisible);
    
    domeBodies.forEach(body => {
      body.render.visible = newVisible;
    });
  }, [domeVisible]);

  // Handle upgrade purchase
  const handleUpgrade = (upgradeType) => {
    const cost = UPGRADE_COSTS[upgradeType];
    
    if (coins >= cost) {
      setCoins(prev => prev - cost);
      
      if (upgradeType === 'maxHealth') {
        // Increase max health by 50, keep health percentage
        const healthPercent = castleHealth / upgrades.maxHealth;
        const newMaxHealth = upgrades.maxHealth + 50;
        setCastleHealth(Math.round(healthPercent * newMaxHealth));
        setUpgrades(prev => ({
          ...prev,
          maxHealth: newMaxHealth
        }));
      } else {
        setUpgrades(prev => ({
          ...prev,
          [upgradeType]: prev[upgradeType] + 1
        }));
      }
    }
  };

  // Heal castle
  const handleHeal = () => {
    const healCost = 25;
    const healAmount = 50;
    if (coins >= healCost) {
      setCoins(prev => prev - healCost);
      setCastleHealth(prev => Math.min(prev + healAmount, upgrades.maxHealth));
    }
  };

  // Proceed to next stage
  const handleNextStage = () => {
    // Clear remaining enemies
    const engine = engineRef.current;
    if (engine) {
      enemiesRef.current.forEach(enemy => {
        World.remove(engine.world, enemy);
      });
      enemiesRef.current = [];
    }
    
    stageManager.nextStage();
    setGameState('playing');
  };

  // Reset current stage
  const handleResetStage = () => {
    const engine = engineRef.current;
    if (engine) {
      enemiesRef.current.forEach(enemy => {
        World.remove(engine.world, enemy);
      });
      enemiesRef.current = [];
    }
    
    if (spawnIntervalRef.current) {
      clearInterval(spawnIntervalRef.current);
      spawnIntervalRef.current = null;
    }
    
    stageManager.initStage(stageManager.stage);
    setGameState('playing');
  };

  // Respawn stuck enemies at starting position
  const handleRespawnEnemies = () => {
    console.log("Respawning enemies...");
    const engine = engineRef.current;
    if (!engine) console.log("no-engine!!"); return;
    
    const groundY = window.innerHeight - 40;
    
    enemiesRef.current.forEach(enemy => {
      if (enemy && !enemy.isRemoved) {
        // Reset position to spawn point
        const spawnY = groundY - enemy.circleRadius;
        Matter.Body.setPosition(enemy, { x: 50, y: spawnY });
        Matter.Body.setVelocity(enemy, { x: enemy.speed, y: 0 });
        enemy.isOnGround = true;
        enemy.isStunned = false;
        Matter.Sleeping.set(enemy, false);
      }
    });
  };

  return (
    <div className="game-container">
      {/* Milestone notification */}
      {stageManager.milestone && (
        <div className="milestone-notification">
          {stageManager.milestone}
        </div>
      )}

      {/* HUD */}
      <HUD 
        stage={stageManager.stage} 
        enemiesDefeated={stageManager.enemiesDefeated}
        enemiesSpawned={stageManager.enemiesSpawned}
        totalEnemies={stageManager.totalEnemies}
        coins={coins} 
        castleHealth={castleHealth} 
        maxHealth={upgrades.maxHealth} 
      />

      {/* Game Canvas */}
      <div ref={sceneRef} className="game-canvas" />

      {/* Damage Indicators */}
      <DamageIndicators indicators={damageIndicators} />

      {/* Upgrade Menu */}
      {gameState === 'upgrading' && (
        <UpgradeMenu 
          coins={coins}
          upgrades={upgrades}
          onUpgrade={handleUpgrade}
          onNextStage={handleNextStage}
        />
      )}

      {/* Stage Complete Screen */}
      {gameState === 'stageComplete' && (
        <StageCompleteScreen
          stage={stageManager.stage}
          enemiesDefeated={stageManager.enemiesDefeated}
          coins={coins}
          castleHealth={castleHealth}
          maxHealth={upgrades.maxHealth}
          onHeal={handleHeal}
          onUpgrade={handleUpgrade}
          upgrades={upgrades}
          onNextStage={handleNextStage}
        />
      )}

      {/* Game Over Screen */}
      {gameState === 'gameover' && (
        <GameOverScreen stage={stageManager.stage} coins={coins} />
      )}

      {/* Controls Info */}
      <ControlsInfo 
        gameState={gameState}
        onToggleUpgrades={() => setGameState(gameState === 'playing' ? 'upgrading' : 'playing')}
        onResetStage={handleResetStage}
        onRespawnEnemies={handleRespawnEnemies}
        onToggleDome={toggleDomeVisibility}
        domeVisible={domeVisible}
        cameraZoom={cameraZoom}
        onZoomChange={setCameraZoom}
      />
    </div>
  );
};

// Sub-components
const HUD = ({ stage, enemiesDefeated, enemiesSpawned, totalEnemies, coins, castleHealth, maxHealth }) => (
  <div className="hud">
    <div className="hud-item">
      <span className="hud-label">Stage:</span>
      <span className="hud-value">{stage}</span>
    </div>
    <div className="hud-item">
      <span className="hud-label">Spawned:</span>
      <span className="hud-value">{enemiesSpawned}/{totalEnemies}</span>
    </div>
    <div className="hud-item">
      <span className="hud-label">Defeated:</span>
      <span className="hud-value">{enemiesDefeated}/{totalEnemies}</span>
    </div>
    <div className="hud-item">
      <span className="hud-label">Coins:</span>
      <span className="hud-value">💰 {coins}</span>
    </div>
    <div className="hud-item">
      <span className="hud-label">Castle Health:</span>
      <div className="health-bar">
        <div 
          className="health-bar-fill" 
          style={{ width: `${(castleHealth / maxHealth) * 100}%` }}
        />
      </div>
      <span className="hud-value">{castleHealth}/{maxHealth}</span>
    </div>
  </div>
);

const DamageIndicators = ({ indicators }) => (
  <>
    {indicators.map(indicator => {
      const style = getDamageStyle(indicator.damage, indicator.type);
      
      return (
        <div
          key={indicator.id}
          className="damage-indicator"
          style={{
            position: 'absolute',
            left: `${indicator.x}px`,
            top: `${indicator.y}px`,
            color: style.color,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            pointerEvents: 'none',
            textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
            animation: 'damageFloat 1s ease-out forwards',
            zIndex: 1000
          }}
        >
          -{indicator.damage}
        </div>
      );
    })}
  </>
);

const UpgradeMenu = ({ coins, upgrades, onUpgrade, onNextStage }) => (
  <div className="upgrade-menu">
    <h2>Upgrade Your Castle</h2>
    <div className="upgrade-grid">
      <div className="upgrade-section">
        <h3>Basic Upgrades</h3>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('maxHealth')}
          disabled={coins < UPGRADE_COSTS.maxHealth}
        >
          Max Health (+50) - 💰{UPGRADE_COSTS.maxHealth}
        </button>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('repairSpeed')}
          disabled={coins < UPGRADE_COSTS.repairSpeed}
        >
          Repair Speed - 💰{UPGRADE_COSTS.repairSpeed}
        </button>
      </div>
      <div className="upgrade-section">
        <h3>Advanced Upgrades</h3>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('archers')}
          disabled={coins < UPGRADE_COSTS.archers}
        >
          Archers (Lv.{upgrades.archers}) - 💰{UPGRADE_COSTS.archers}
        </button>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('lavaDrop')}
          disabled={coins < UPGRADE_COSTS.lavaDrop}
        >
          Lava Drop (Lv.{upgrades.lavaDrop}) - 💰{UPGRADE_COSTS.lavaDrop}
        </button>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('trebuchet')}
          disabled={coins < UPGRADE_COSTS.trebuchet}
        >
          Trebuchet (Lv.{upgrades.trebuchet}) - 💰{UPGRADE_COSTS.trebuchet}
        </button>
      </div>
    </div>
    <button className="next-stage-btn" onClick={onNextStage}>
      Next Stage →
    </button>
  </div>
);

const GameOverScreen = ({ stage, coins }) => (
  <div className="game-over">
    <h1>Game Over</h1>
    <p>You survived {stage} stages!</p>
    <p>Total Coins Earned: 💰{coins}</p>
    <button onClick={() => window.location.reload()}>
      Play Again
    </button>
  </div>
);

const StageCompleteScreen = ({ stage, enemiesDefeated, coins, castleHealth, maxHealth, onHeal, onUpgrade, upgrades, onNextStage }) => (
  <div className="stage-complete">
    <h1>🎉 Stage {stage} Complete!</h1>
    <div className="stage-stats">
      <p>Enemies Defeated: {enemiesDefeated}</p>
      <p>Castle Health: {castleHealth}/{maxHealth}</p>
      <p>Coins: 💰 {coins}</p>
    </div>
    
    <div className="stage-actions">
      <div className="heal-section">
        <h3>🏥 Heal Castle</h3>
        <button 
          className="heal-btn"
          onClick={onHeal}
          disabled={coins < 25 || castleHealth >= maxHealth}
        >
          Heal +50 HP - 💰25
        </button>
      </div>

      <div className="upgrade-section">
        <h3>⚔️ Quick Upgrades</h3>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('maxHealth')}
          disabled={coins < UPGRADE_COSTS.maxHealth}
        >
          Max Health (+50) - 💰{UPGRADE_COSTS.maxHealth}
        </button>
        <button 
          className="upgrade-btn"
          onClick={() => onUpgrade('archers')}
          disabled={coins < UPGRADE_COSTS.archers}
        >
          Archers (Lv.{upgrades.archers}) - 💰{UPGRADE_COSTS.archers}
        </button>
      </div>
    </div>

    <button className="next-stage-btn" onClick={onNextStage}>
      Next Stage →
    </button>
  </div>
);

const ControlsInfo = ({ gameState, onToggleUpgrades, onResetStage, onRespawnEnemies, onToggleDome, domeVisible, cameraZoom, onZoomChange }) => (
  <div className="controls-info">
    <p>🎮 Drag and throw enemies into the air!</p>
    <p>💥 Higher velocity = More damage!</p>
    <div className="controls-buttons">
      <button 
        className="reset-stage-btn"
        onClick={onResetStage}
      >
        🔄 Reset Stage
      </button>
      <button 
        className="respawn-btn"
        onClick={onRespawnEnemies}
      >
        📍 Respawn Stuck
      </button>
    </div>
    <div className="debug-controls" style={{ marginTop: '10px', borderTop: '1px solid #ccc', paddingTop: '10px' }}>
      <p style={{ fontSize: '12px', color: '#666' }}>🔧 Debug Controls</p>
      <button 
        style={{ marginRight: '5px', fontSize: '12px' }}
        onClick={onToggleDome}
      >
        {domeVisible ? '🔵 Hide Dome' : '⚪ Show Dome'}
      </button>
      <div style={{ marginTop: '5px' }}>
        <label style={{ fontSize: '12px' }}>Zoom: {cameraZoom.toFixed(2)}x</label>
        <input 
          type="range" 
          min="0.1" 
          max="1" 
          step="0.05" 
          value={cameraZoom}
          onChange={(e) => onZoomChange(parseFloat(e.target.value))}
          style={{ width: '100px', marginLeft: '5px' }}
        />
      </div>
    </div>
  </div>
);

export default Game;
