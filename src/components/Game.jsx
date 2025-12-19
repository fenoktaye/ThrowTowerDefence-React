import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import './Game.css';

const Game = () => {
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const renderRef = useRef(null);
  const [coins, setCoins] = useState(0);
  const [stage, setStage] = useState(1);
  const [wave, setWave] = useState(1);
  const [gameState, setGameState] = useState('playing'); // 'playing', 'upgrading', 'gameover'
  const [castleHealth, setCastleHealth] = useState(100);
  const [upgrades, setUpgrades] = useState({
    maxHealth: 100,
    repairSpeed: 1,
    archers: 0,
    lavaDrop: 0,
    trebuchet: 0
  });

  const enemiesRef = useRef([]);
  const mouseConstraintRef = useRef(null);
  const runnerRef = useRef(null);
  const [damageIndicators, setDamageIndicators] = useState([]);
  const [gravity, setGravity] = useState(3);

  useEffect(() => {
    // Create Matter.js engine and world
    const Engine = Matter.Engine;
    const Render = Matter.Render;
    const World = Matter.World;
    const Bodies = Matter.Bodies;
    const Mouse = Matter.Mouse;
    const MouseConstraint = Matter.MouseConstraint;
    const Events = Matter.Events;
    const Runner = Matter.Runner;

    const engine = Engine.create({
      gravity: { x: 0, y: gravity } // Increased gravity for faster falling
    });
    engineRef.current = engine;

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

    // Create ground
    const ground = Bodies.rectangle(
      window.innerWidth / 2,
      window.innerHeight - 20,
      window.innerWidth,
      40,
      {
        isStatic: true,
        friction: 0.01, // Very low friction
        frictionStatic: 0.01,
        render: {
          fillStyle: '#8B4513'
        },
        label: 'ground',
        collisionFilter: {
          category: 0x0001, // Ground category
          mask: 0xFFFF // Collides with everything
        }
      }
    );

    // Create castle (right side)
    const castleWidth = 150;
    const castleHeight = 200;
    const castle = Bodies.rectangle(
      window.innerWidth - castleWidth / 2 - 50,
      window.innerHeight - castleHeight / 2 - 40,
      castleWidth,
      castleHeight,
      {
        isStatic: true,
        render: {
          fillStyle: '#808080',
          strokeStyle: '#404040',
          lineWidth: 3
        },
        label: 'castle',
        collisionFilter: {
          category: 0x0004, // Castle category
          mask: 0xFFFF // Collides with everything
        }
      }
    );

    // Add castle decorations (towers)
    const leftTower = Bodies.rectangle(
      castle.position.x - castleWidth / 2 + 20,
      castle.position.y - castleHeight / 2 - 30,
      40,
      60,
      {
        isStatic: true,
        render: {
          fillStyle: '#606060'
        }
      }
    );

    const rightTower = Bodies.rectangle(
      castle.position.x + castleWidth / 2 - 20,
      castle.position.y - castleHeight / 2 - 30,
      40,
      60,
      {
        isStatic: true,
        render: {
          fillStyle: '#606060'
        }
      }
    );

    // Create invisible walls on left and right (but not top)
    const wallThickness = 50;
    
    const leftWall = Bodies.rectangle(
      -wallThickness / 2,
      window.innerHeight / 2,
      wallThickness,
      window.innerHeight * 2, // Extra tall to catch everything
      {
        isStatic: true,
        render: {
          fillStyle: 'transparent',
          visible: false
        },
        label: 'wall'
      }
    );

    const rightWall = Bodies.rectangle(
      window.innerWidth + wallThickness / 2,
      window.innerHeight / 2,
      wallThickness,
      window.innerHeight * 2,
      {
        isStatic: true,
        render: {
          fillStyle: 'transparent',
          visible: false
        },
        label: 'wall'
      }
    );

    World.add(engine.world, [ground, castle, leftTower, rightTower, leftWall, rightWall]);

    // Mouse control for dragging enemies
    const mouse = Mouse.create(render.canvas);
    const mouseConstraint = MouseConstraint.create(engine, {
      mouse: mouse,
      constraint: {
        stiffness: 1,
        render: {
          visible: true // Make it visible for debugging
        }
      }
    });
    
    // Keep the mouse in sync with rendering
    render.mouse = mouse;
    
    mouseConstraintRef.current = mouseConstraint;

    World.add(engine.world, mouseConstraint);

    // Limit velocity when releasing mouse
    Events.on(mouseConstraint, 'enddrag', (event) => {
      const body = event.body;
      if (body.label === 'enemy') {
        const maxVelocity = gravity * 23; // Maximum velocity cap
        const currentSpeed = Matter.Vector.magnitude(body.velocity);
        
        // Only limit if velocity is too high
        if (currentSpeed > maxVelocity) {
          const scale = maxVelocity / currentSpeed;
          Matter.Body.setVelocity(body, {
            x: body.velocity.x * scale,
            y: body.velocity.y * scale
          });
        }
      }
    });

    // Function to show damage indicator
    const showDamageIndicator = (x, y, damage, type = 'ground') => {
      const id = Date.now() + Math.random();
      const indicator = {
        id,
        x,
        y,
        damage,
        type,
        opacity: 1
      };
      
      setDamageIndicators(prev => [...prev, indicator]);
      
      // Remove after animation
      setTimeout(() => {
        setDamageIndicators(prev => prev.filter(ind => ind.id !== id));
      }, 1000);
    };

    // Collision detection
    Events.on(engine, 'collisionStart', (event) => {
      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;
        
        // Check if enemy hits ground
        if ((bodyA.label === 'enemy' && bodyB.label === 'ground') ||
            (bodyB.label === 'enemy' && bodyA.label === 'ground')) {
          const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
          
          // Calculate impact velocity
          const velocity = Matter.Vector.magnitude(enemy.velocity);
          
          // Mark as on ground
          enemy.isOnGround = true;
          
          // Damage based on velocity
          if (velocity > 10) {
            const damage = Math.floor(velocity * 2.5);
            enemy.health -= damage;
            
            // Show damage indicator
            showDamageIndicator(enemy.position.x, enemy.position.y - 50, damage, 'ground');
            
            // Stun enemy for 0.2 seconds after impact
            enemy.isStunned = true;
            Matter.Body.setVelocity(enemy, { x: 0, y: 0 });
            
            setTimeout(() => {
              if (enemy.health > 0) {
                enemy.isStunned = false;
              }
            }, 200); // 0.2 seconds
            Matter.Body.setVelocity(enemy, { x: enemy.speed, y: 0 });
            // Change color based on damage
            if (enemy.health <= 0) {
              // Enemy dies - create explosion effect
              createExplosion(enemy.position.x, enemy.position.y);
              Matter.World.remove(engine.world, enemy);
              enemiesRef.current = enemiesRef.current.filter(e => e !== enemy);
              setCoins(prev => prev + 10);
            } else {
              enemy.render.fillStyle = `rgb(${255 - enemy.health * 2}, ${enemy.health * 2}, 0)`;
            }
          }
        }

        // Check if enemy hits castle
        if ((bodyA.label === 'enemy' && bodyB.label === 'castle') ||
            (bodyB.label === 'enemy' && bodyA.label === 'castle')) {
          const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
          const damage = 5;
          
          // Show damage indicator on castle
          showDamageIndicator(
            window.innerWidth - 150,
            window.innerHeight - 300,
            damage,
            'castle'
          );
          
          setCastleHealth(prev => Math.max(0, prev - damage));
          Matter.World.remove(engine.world, enemy);
          enemiesRef.current = enemiesRef.current.filter(e => e !== enemy);
        }
      });
    });

    // Track when enemy leaves ground
    Events.on(engine, 'collisionEnd', (event) => {
      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;
        
        if ((bodyA.label === 'enemy' && bodyB.label === 'ground') ||
            (bodyB.label === 'enemy' && bodyA.label === 'ground')) {
          const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
          enemy.isOnGround = false;
        }
      });
    });

    // Function to spawn enemy (defined inside useEffect)
    const spawnEnemyNow = () => {
      const size = 30 + Math.random() * 20;
      const spawnY = window.innerHeight - size - 60; // Spawn above ground
      
      const enemy = Bodies.circle(
        50, // Spawn from far left
        spawnY,
        size,
        {
          restitution: 0.6,
          friction: 0.001, // Almost no friction
          frictionStatic: 0.01,
          density: 1,
          frictionAir: 0.01, // Very low air friction
          render: {
            fillStyle: '#FF0000',
            strokeStyle: '#000',
            lineWidth: 2,
          },
          label: 'enemy',
          sleepThreshold: Infinity, // Never sleep
          isSleeping: false,
          collisionFilter: {
            category: 0x0002, // Enemy category
            mask: 0x0001 | 0x0004 // Collides with ground (0x0001) and castle (0x0004), NOT other enemies
          }
        }
      );
      
      enemy.health = 100;
      enemy.speed = 2 + Math.random() * 3; // Store base speed for each enemy
      enemy.isStunned = false;
      enemy.isOnGround = false;
      
      // Set initial velocity
        Matter.Body.setVelocity(enemy, { x: enemy.speed, y:  0 });
      
      // Force awake
      Matter.Sleeping.set(enemy, false);
      
      World.add(engine.world, enemy);
      enemiesRef.current.push(enemy);
      
      console.log('Enemy spawned at:', enemy.position, 'with speed:', enemy.speed);
    };

    // Run engine and renderer
    const runner = Runner.create();
    Runner.run(runner, engine);
    Render.run(render);


    // Render health bars on enemies
    Events.on(render, 'afterRender', () => {
      const context = render.context;
      
      enemiesRef.current.forEach(enemy => {
        if (enemy.health > 0) {
          const barWidth = enemy.circleRadius * 2;
          const barHeight = 5;
          const x = enemy.position.x - barWidth / 2;
          const y = enemy.position.y - enemy.circleRadius - 15;
          
          // Background
          context.fillStyle = 'rgba(0, 0, 0, 0.5)';
          context.fillRect(x, y, barWidth, barHeight);
          
          // Health bar
          const healthPercent = enemy.health / 100;
          context.fillStyle = healthPercent > 0.5 ? '#00FF00' : healthPercent > 0.25 ? '#FFA500' : '#FF0000';
          context.fillRect(x, y, barWidth * healthPercent, barHeight);
          
          // Border
          context.strokeStyle = '#000';
          context.lineWidth = 1;
          context.strokeRect(x, y, barWidth, barHeight);
        }
      });
    });

    // Spawn first enemy immediately
    setTimeout(() => spawnEnemyNow(), 500);

    
    // Spawn enemies periodically
    const spawnInterval = setInterval(() => {
      if (gameState === 'playing') {
        spawnEnemyNow();
      } 
    }, 3000);

    setTimeout(() => clearInterval(spawnInterval), 10500);

    // Cleanup
    return () => {
      clearInterval(spawnInterval);
      Render.stop(render);
      Runner.stop(runner);
      World.clear(engine.world);
      Engine.clear(engine);
      render.canvas.remove();
      render.textures = {};
    };
  }, [gameState]);

  const createExplosion = (x, y) => {
    const Bodies = Matter.Bodies;
    const World = Matter.World;
    
    // Create particles for explosion effect
    for (let i = 0; i < 10; i++) {
      const particle = Bodies.circle(x, y, 5, {
        render: {
          fillStyle: '#FF0000'
        },
        restitution: 0.5
      });
      
      // Add random velocity to particles
      Matter.Body.setVelocity(particle, {
        x: (Math.random() - 0.5) * 10,
        y: (Math.random() - 0.5) * 10
      });
      
      World.add(engineRef.current.world, particle);
      
      // Remove particles after a short time
      setTimeout(() => {
        Matter.World.remove(engineRef.current.world, particle);
      }, 1000);
    }
  };

  const handleUpgrade = (upgradeType) => {
    const costs = {
      maxHealth: 50,
      repairSpeed: 30,
      archers: 100,
      lavaDrop: 150,
      trebuchet: 200
    };

    if (coins >= costs[upgradeType]) {
      setCoins(prev => prev - costs[upgradeType]);
      setUpgrades(prev => ({
        ...prev,
        [upgradeType]: prev[upgradeType] + 1
      }));
      
      if (upgradeType === 'maxHealth') {
        setCastleHealth(prev => Math.min(prev + 50, upgrades.maxHealth + 50));
      }
    }
  };

  const nextStage = () => {
    setStage(prev => prev + 1);
    setWave(1);
    setGameState('playing');
    setCastleHealth(upgrades.maxHealth);
  };

  useEffect(() => {
    if (castleHealth <= 0) {
      setGameState('gameover');
    }
  }, [castleHealth]);

  return (
    <div className="game-container">
      <div className="hud">
        <div className="hud-item">
          <span className="hud-label">Stage:</span>
          <span className="hud-value">{stage}</span>
        </div>
        <div className="hud-item">
          <span className="hud-label">Wave:</span>
          <span className="hud-value">{wave}</span>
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
              style={{ width: `${(castleHealth / upgrades.maxHealth) * 100}%` }}
            />
          </div>
          <span className="hud-value">{castleHealth}/{upgrades.maxHealth}</span>
        </div>
      </div>

      <div ref={sceneRef} className="game-canvas" />

      {/* Damage Indicators */}
      {damageIndicators.map(indicator => {
        const getDamageStyle = () => {
          if (indicator.type === 'castle') {
            return {
              color: '#FF0000',
              fontSize: '32px',
              fontWeight: 'bold'
            };
          }
          
          // Ground damage - color and size based on damage amount
          const damage = indicator.damage;
          let color, fontSize;
          
          if (damage < 30) {
            color = '#00FF00'; // Green for low damage
            fontSize = '20px';
          } else if (damage < 60) {
            color = '#FFA500'; // Orange for medium damage
            fontSize = '28px';
          } else {
            color = '#FF0000'; // Red for high damage
            fontSize = '36px';
          }
          
          return { color, fontSize, fontWeight: 'bold' };
        };
        
        const style = getDamageStyle();
        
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

      {gameState === 'upgrading' && (
        <div className="upgrade-menu">
          <h2>Upgrade Your Castle</h2>
          <div className="upgrade-grid">
            <div className="upgrade-section">
              <h3>Basic Upgrades</h3>
              <button 
                className="upgrade-btn"
                onClick={() => handleUpgrade('maxHealth')}
                disabled={coins < 50}
              >
                Max Health (+50) - 💰50
              </button>
              <button 
                className="upgrade-btn"
                onClick={() => handleUpgrade('repairSpeed')}
                disabled={coins < 30}
              >
                Repair Speed - 💰30
              </button>
            </div>
            <div className="upgrade-section">
              <h3>Advanced Upgrades</h3>
              <button 
                className="upgrade-btn"
                onClick={() => handleUpgrade('archers')}
                disabled={coins < 100}
              >
                Archers (Lv.{upgrades.archers}) - 💰100
              </button>
              <button 
                className="upgrade-btn"
                onClick={() => handleUpgrade('lavaDrop')}
                disabled={coins < 150}
              >
                Lava Drop (Lv.{upgrades.lavaDrop}) - 💰150
              </button>
              <button 
                className="upgrade-btn"
                onClick={() => handleUpgrade('trebuchet')}
                disabled={coins < 200}
              >
                Trebuchet (Lv.{upgrades.trebuchet}) - 💰200
              </button>
            </div>
          </div>
          <button className="next-stage-btn" onClick={nextStage}>
            Next Stage →
          </button>
        </div>
      )}

      {gameState === 'gameover' && (
        <div className="game-over">
          <h1>Game Over</h1>
          <p>You survived {stage} stages!</p>
          <p>Total Coins Earned: 💰{coins}</p>
          <button onClick={() => window.location.reload()}>
            Play Again
          </button>
        </div>
      )}

      <div className="controls-info">
        <p>🎮 Drag and throw enemies into the air!</p>
        <p>💥 Higher velocity = More damage!</p>
        <button 
          className="upgrade-toggle-btn"
          onClick={() => setGameState(gameState === 'playing' ? 'upgrading' : 'playing')}
        >
          {gameState === 'playing' ? '⚙️ Upgrades' : '▶️ Resume'}
        </button>
      </div>
    </div>
  );
};

export default Game;
