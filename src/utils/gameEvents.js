import Matter from 'matter-js';

const { Events, World, Body, Sleeping, Vector } = Matter;

/**
 * Setup velocity limiting on drag release
 */
export const setupVelocityLimiter = (mouseConstraint, gravity) => {
  const maxVelocity = gravity * 23;

  // Prevent dragging non-throwable enemies
  Events.on(mouseConstraint, 'startdrag', (event) => {
    const body = event.body;
    if (body?.label === 'enemy' && body.throwable === false) {
      // Release immediately if not throwable
      mouseConstraint.body = null;
    }
  });

  Events.on(mouseConstraint, 'enddrag', (event) => {
    const body = event.body;
    if (body?.label === 'enemy' && body.throwable !== false) {
      // Reduce horizontal velocity (keep more vertical for height)
      const horizontalDamping = 0.5; // Reduce horizontal by 50%
      
      Body.setVelocity(body, {
        x: body.velocity.x * horizontalDamping,
        y: body.velocity.y
      });
      
      // Now apply max velocity cap
      const currentSpeed = Vector.magnitude(body.velocity);
      
      if (currentSpeed > maxVelocity) {
        const scale = maxVelocity / currentSpeed;
        Body.setVelocity(body, {
          x: body.velocity.x * scale,
          y: body.velocity.y * scale
        });
      }
    }
  });
};

/**
 * Setup collision event handlers
 */
export const setupCollisionHandlers = (engine, {
  onEnemyGroundHit,
  onEnemyCastleHit,
  onEnemyLeaveGround
}) => {
  // Collision start
  Events.on(engine, 'collisionStart', (event) => {
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
      
      // Enemy hits ground
      if ((bodyA.label === 'enemy' && bodyB.label === 'ground') ||
          (bodyB.label === 'enemy' && bodyA.label === 'ground')) {
        const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
        onEnemyGroundHit?.(enemy);
      }

      // Enemy hits castle
      if ((bodyA.label === 'enemy' && bodyB.label === 'castle') ||
          (bodyB.label === 'enemy' && bodyA.label === 'castle')) {
        const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
        onEnemyCastleHit?.(enemy);
      }
    });
  });

  // Collision active - continuously update ground state while touching
  Events.on(engine, 'collisionActive', (event) => {
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
      
      if ((bodyA.label === 'enemy' && bodyB.label === 'ground') ||
          (bodyB.label === 'enemy' && bodyA.label === 'ground')) {
        const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
        if (!enemy.isOnGround) {
          enemy.isOnGround = true;
        }
      }
    });
  });

  // Collision end
  Events.on(engine, 'collisionEnd', (event) => {
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
      
      if ((bodyA.label === 'enemy' && bodyB.label === 'ground') ||
          (bodyB.label === 'enemy' && bodyA.label === 'ground')) {
        const enemy = bodyA.label === 'enemy' ? bodyA : bodyB;
        onEnemyLeaveGround?.(enemy);
      }
    });
  });
};

/**
 * Setup enemy movement in afterUpdate (runs AFTER physics solver)
 */
export const setupEnemyMovement = (engine, enemiesRef, mouseConstraintRef, onEnemyOutOfBounds) => {
  Events.on(engine, 'afterUpdate', () => {
    const draggedBody = mouseConstraintRef.current?.body;
    
    for (let i = 0; i < enemiesRef.current.length; i++) {
      const enemy = enemiesRef.current[i];
      
      if (!enemy || enemy.isRemoved) continue;
      
      // Check if enemy is out of bounds
      const pos = enemy.position;
      //get screen dimensions
      if(!enemy.handledOutBound){ //already checked

        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;
        const margin = 100; // Extra margin beyond screen edges
        
        const isFellBelow =   pos.y > screenHeight + margin; // Fell below screen
        const isTooHigh =  pos.y < -margin * 2;             // Too high above screen
        const isTooFarLeft =  pos.x < -margin;                 // Too far left
        const isTooFarRight = pos.x > screenWidth + margin;      // Too far right
        const isOutOfBounds = isFellBelow || isTooHigh || isTooFarLeft || isTooFarRight;

        if (isOutOfBounds) {
          console.log('>>>>>> Enemy out of bounds: CHECKED:', enemy.handledOutBound, "below:" + isFellBelow, "left:" + isTooFarLeft, "right:" + isTooFarRight, "top:" + isTooHigh);
          //onEnemyOutOfBounds?.(enemy,isFellBelow,isTooFarLeft,isTooFarRight,isTooHigh);
          continue;
        }
      }
      // Skip movement logic if being dragged, stunned, or dead
      if (enemy === draggedBody || enemy.isStunned || enemy.health <= 0) continue;
      
      // Flying enemies hover and move constantly
      if (enemy.isFlying) {
        Body.applyForce(enemy, enemy.position, { 
          x: 0, 
          y: -engine.gravity.y * enemy.mass * 0.001 
        });
        Body.setVelocity(enemy, { x: enemy.speed, y: Math.sin(Date.now() / 500) * 0.5 });
      } else if (enemy.isOnGround) {
        // Only set velocity when on ground - let physics handle airborne enemies
        Body.setVelocity(enemy, { x: enemy.speed, y: enemy.velocity.y });
      }
      
      Sleeping.set(enemy, false);
    }
  });
};

/**
 * Setup health bar rendering
 * Returns cleanup function
 */
export const setupHealthBarRenderer = (render, enemiesRef, engineRef) => {
  const handler = () => {
    const context = render.context;
    const engine = engineRef.current;
    if (!engine) return;
    
    // Get bodies currently in the world
    const worldBodies = engine.world.bodies;
    
    enemiesRef.current.forEach(enemy => {
      // Only render if enemy body is actually in the world
      if (enemy && 
          enemy.health > 0 && 
          enemy.circleRadius && 
          worldBodies.includes(enemy)) {
        const barWidth = enemy.circleRadius * 2;
        const barHeight = 5;
        const x = enemy.position.x - barWidth / 2;
        const y = enemy.position.y - enemy.circleRadius - 15;
        
        // Background
        context.fillStyle = 'rgba(0, 0, 0, 0.5)';
        context.fillRect(x, y, barWidth, barHeight);
        
        // Health bar - scale based on maxHealth
        const maxHealth = enemy.maxHealth || 100;
        const healthPercent = enemy.health / maxHealth;
        context.fillStyle = healthPercent > 0.5 ? '#00FF00' : 
                           healthPercent > 0.25 ? '#FFA500' : '#FF0000';
        context.fillRect(x, y, barWidth * healthPercent, barHeight);
        
        // Border
        context.strokeStyle = '#000';
        context.lineWidth = 1;
        context.strokeRect(x, y, barWidth, barHeight);

        // Draw enemy type indicator for non-basic enemies
        if (enemy.enemyType && enemy.enemyType !== 'basic') {
          context.fillStyle = '#FFF';
          context.font = '10px Arial';
          context.textAlign = 'center';
          const typeLabel = enemy.enemyType.charAt(0).toUpperCase();
          context.fillText(typeLabel, enemy.position.x, y - 5);
        }

        // Draw wing indicator for flying enemies
        if (enemy.isFlying) {
          context.fillStyle = '#FFD700';
          context.font = '12px Arial';
          context.textAlign = 'center';
          context.fillText('🦋', enemy.position.x, enemy.position.y - enemy.circleRadius - 25);
        }

        // DEBUG: Show velocity and state under enemy
        context.fillStyle = '#FFF';
        context.font = 'bold 10px monospace';
        context.textAlign = 'center';
        const vx = enemy.velocity.x.toFixed(1);
        const vy = enemy.velocity.y.toFixed(1);
        const spd = enemy.speed?.toFixed(1) || 'N/A';
        
        // Determine state
        let state = 'Air';
        if (enemy.isStunned) state = 'Stunned';
        else if (enemy.isOnGround) state = 'Ground';
        else if (enemy.isFlying) state = 'Flying';
        
        context.fillText(`vx:${vx} vy:${vy} spd:${spd}`, enemy.position.x, enemy.position.y + enemy.circleRadius + 12);
        context.fillText(`[${state}]`, enemy.position.x, enemy.position.y + enemy.circleRadius + 24);
      }
    });
  };
  
  Events.on(render, 'afterRender', handler);
  
  // Return cleanup function
  return () => {
    Events.off(render, 'afterRender', handler);
  };
};

/**
 * Remove enemy from world and array
 */
export const removeEnemy = (engine, enemy, enemiesRef) => {
  if (!enemy || enemy.isRemoved) return; // Already removed
  
  enemy.health = 0; // Ensures health bar won't render
  enemy.isRemoved = true; // Mark as removed
  
  // Find index and splice instead of filter to avoid creating new array during iteration
  const index = enemiesRef.current.indexOf(enemy);
  if (index > -1) {
    enemiesRef.current.splice(index, 1);
  }
  
  // Remove from physics world
  try {
    World.remove(engine.world, enemy);
  } catch (e) {
    // Body might already be removed
  }
};

/**
 * Spawn enemy into the world
 * @param {string} type - enemy type from EnemyConfig
 */
export const spawnEnemy = (engine, enemiesRef, createEnemyFn, type = 'basic') => {
  const enemy = createEnemyFn(50, 0, type); // Create at temp position
  
  // Calculate spawn position based on enemy size
  const groundY = window.innerHeight - 40; // Top of ground
  const spawnY = groundY - enemy.circleRadius; // Just above ground
  
  // Flying enemies spawn higher
  if (enemy.isFlying) {
    Body.setPosition(enemy, { x: 50, y: 150 });
    enemy.isOnGround = false;
  } else {
    Body.setPosition(enemy, { x: 50, y: spawnY });
    enemy.isOnGround = true; // Start on ground
  }
  
  // Set initial velocity
  Body.setVelocity(enemy, { x: enemy.speed, y: 0 });
  Sleeping.set(enemy, false);
  
  World.add(engine.world, enemy);
  enemiesRef.current.push(enemy);
  
  console.log('Enemy spawned:', type, 'at', enemy.position, 'isOnGround:', enemy.isOnGround);
  
  return enemy;
};
