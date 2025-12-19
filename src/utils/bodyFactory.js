import Matter from 'matter-js';
import { getEnemyConfig, getRandomInRange } from '../config/EnemyConfig';

const { Bodies } = Matter;

// Collision categories
export const COLLISION_CATEGORIES = {
  GROUND: 0x0001,
  ENEMY: 0x0002,
  CASTLE: 0x0004,
  DOME: 0x0008
};

/**
 * Create the ground body
 */
export const createGround = () => {
  const groundWidth = window.innerWidth; // Same width as dome (radiusX * 2 = screenWidth)
  return Bodies.rectangle(
    window.innerWidth / 2,
    window.innerHeight - 20,
    groundWidth,
    40,
    {
      isStatic: true,
      friction: 0.001,
      frictionStatic: 0.001,
      render: { fillStyle: '#8B4513' },
      label: 'ground',
      collisionFilter: {
        category: COLLISION_CATEGORIES.GROUND,
        mask: 0xFFFF
      }
    }
  );
};

/**
 * Create the castle and its towers
 */
export const createCastle = () => {
  const castleWidth = 150;
  const castleHeight = 200;
  const castleX = window.innerWidth - castleWidth / 2 - 50;
  const castleY = window.innerHeight - castleHeight / 2 - 40;

  const castle = Bodies.rectangle(
    castleX,
    castleY,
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
        category: COLLISION_CATEGORIES.CASTLE,
        mask: 0xFFFF
      }
    }
  );

  const leftTower = Bodies.rectangle(
    castleX - castleWidth / 2 + 20,
    castleY - castleHeight / 2 - 30,
    40,
    60,
    {
      isStatic: true,
      render: { fillStyle: '#606060' }
    }
  );

  const rightTower = Bodies.rectangle(
    castleX + castleWidth / 2 - 20,
    castleY - castleHeight / 2 - 30,
    40,
    60,
    {
      isStatic: true,
      render: { fillStyle: '#606060' }
    }
  );

  return { castle, leftTower, rightTower };
};



/**
 * Create a large elliptical dome boundary to contain enemies
 * Full ellipse positioned so screenWidth ground touches the dome walls
 */
export const createDome = (debugVisible = false) => {
  const screenWidth = window.innerWidth;
  const screenHeight = window.innerHeight;
  const groundY = screenHeight - 40; // Ground top position
  


  // Ellipse dimensions
  // radiusX = half of screen width so the ellipse touches screen edges at ground level
  const segments = 48; // More segments for full ellipse
  const radiusX = screenWidth * 2; // Horizontal radius - dome touches screen edges
  const radiusY = screenHeight * 3; // Vertical radius (height) - taller than wide

  // Calculate segment thickness based on arc length
  const avgRadius = (radiusX + radiusY) / 2;
  const segmentThickness = (2 * Math.PI * avgRadius ) / segments + screenWidth/segments;

  const centerX = screenWidth / 2;
  const centerY = groundY - radiusY + segmentThickness + screenWidth/segments; // Center at ground level
  

  
  const domeBodies = [];
  
  // Create full ellipse (0 to 2*PI)
  const startAngle = 0;
  const endAngle = 2 * Math.PI;
  const angleStep = (endAngle - startAngle) / segments;
  
  for (let i = 0; i < segments; i++) {
    const angle = startAngle + (i * angleStep);
    
    // Ellipse parametric equations
    const x = centerX + Math.cos(angle) * radiusX;
    const y = centerY - Math.sin(angle) * radiusY; // Negative sin so top is up
    
    // Calculate tangent angle for proper rotation
    const tangentAngle = Math.atan2(radiusX * Math.cos(angle), radiusY * Math.sin(angle));
    
    // Segment length proportional to local curvature
    const segmentLength = avgRadius * 0.2;
    
    const segment = Bodies.rectangle(
      x,
      y,
      segmentThickness,
      segmentLength,
      {
        isStatic: true,
        angle: tangentAngle, // Perpendicular to tangent (facing inward)
        restitution: 0.8, // Bouncy for ricochets
        friction: 0.1,
        render: { 
          fillStyle: debugVisible ? 'rgba(100, 100, 255, 0.3)' : 'transparent',
          visible: debugVisible,
          strokeStyle: debugVisible ? '#6666FF' : 'transparent',
          lineWidth: 2
        },
        label: 'dome',
        collisionFilter: {
          category: COLLISION_CATEGORIES.DOME,
          mask: COLLISION_CATEGORIES.ENEMY
        }
      }
    );
    domeBodies.push(segment);
  }
  
  return { domeBodies, radiusX, radiusY, centerX, centerY };
};

/**
 * Create an enemy body based on type
 * @param {number} x - spawn x position
 * @param {number} y - spawn y position
 * @param {string} type - enemy type from EnemyConfig
 */
export const createEnemy = (x, y, type = 'basic') => {
  const config = getEnemyConfig(type);
  const size = getRandomInRange(config.sizeRange);
  const speed = getRandomInRange(config.speedRange);

  const enemy = Bodies.circle(x, y, size, {
    restitution: config.restitution,
    friction: 0,
    frictionStatic: 0,
    density: config.density,
    frictionAir: 0,
    render: {
      fillStyle: config.color,
      strokeStyle: config.strokeColor,
      lineWidth: 2
    },
    label: 'enemy',
    sleepThreshold: Infinity,
    isSleeping: false,
    collisionFilter: {
      category: COLLISION_CATEGORIES.ENEMY,
      mask: COLLISION_CATEGORIES.GROUND | COLLISION_CATEGORIES.CASTLE | COLLISION_CATEGORIES.DOME
    }
  });

  // Custom properties from config
  enemy.enemyType = type;
  enemy.health = config.health;
  enemy.maxHealth = config.health;
  enemy.initialSpeed = speed;
  enemy.speed = speed;
  enemy.damage = config.damage;
  enemy.throwable = config.throwable;
  enemy.clickDamage = config.clickDamage;
  enemy.coinReward = config.coinReward;
  enemy.isStunned = false;
  enemy.isOnGround = false;

  // Flying enemy specific
  if (config.flying) {
    enemy.isFlying = true;
    enemy.hitCount = 0;
    enemy.hitsToBreakWings = config.hitsToBreakWings;
    enemy.projectileDamage = config.projectileDamage;
    enemy.projectileInterval = config.projectileInterval;
    enemy.lastProjectileTime = 0;
  }

  return enemy;
};

/**
 * Create explosion particles with enemy color
 */
export const createExplosionParticles = (x, y, color = '#FF0000', count = 10) => {
  const particles = [];
  
  for (let i = 0; i < count; i++) {
    const particle = Bodies.circle(x, y, 5, {
      render: { fillStyle: color },
      restitution: 0.5,
      collisionFilter: {
        category: 0x0008,
        mask: COLLISION_CATEGORIES.GROUND
      }
    });

    particles.push({
      body: particle,
      velocity: {
        x: (Math.random() - 0.5) * 10,
        y: (Math.random() - 0.5) * 10
      }
    });
  }

  return particles;
};
