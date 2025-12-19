/**
 * Enemy Type Configurations
 * All enemy stats and properties defined here
 */

export const ENEMY_TYPES = {
  basic: {
    name: 'Basic',
    color: '#FF0000',
    strokeColor: '#000',
    sizeRange: [30, 50],      // [min, max] radius
    speedRange: [2, 5],       // [min, max] speed
    health: 100,
    damage: 5,                // Damage to castle
    mass: 1,
    density: 1,
    restitution: 0.6,
    throwable: true,
    clickDamage: 0,           // Damage taken per click (0 = not clickable)
    flying: false,
    coinReward: 10
  },

  mid: {
    name: 'Mid',
    color: '#FF6600',
    strokeColor: '#000',
    sizeRange: [50, 70],
    speedRange: [1.5, 3],
    health: 200,
    damage: 10,
    mass: 2,
    density: 2,
    restitution: 0.4,
    throwable: true,
    clickDamage: 0,
    flying: false,
    coinReward: 20
  },

  big: {
    name: 'Big',
    color: '#8B0000',
    strokeColor: '#FFD700',
    sizeRange: [80, 100],
    speedRange: [0.5, 1],
    health: 500,
    damage: 25,
    mass: 10,
    density: 5,
    restitution: 0.2,
    throwable: false,         // Cannot be thrown!
    clickDamage: 25,          // Takes damage on click
    flying: false,
    coinReward: 50
  },

  fast: {
    name: 'Fast',
    color: '#00FF00',
    strokeColor: '#000',
    sizeRange: [20, 35],
    speedRange: [5, 8],
    health: 50,
    damage: 3,
    mass: 0.5,
    density: 0.5,
    restitution: 0.8,
    throwable: true,
    clickDamage: 0,
    flying: false,
    coinReward: 8
  },

  flying: {
    name: 'Flying',
    color: '#9932CC',
    strokeColor: '#FFD700',
    sizeRange: [30, 50],
    speedRange: [2, 4],
    health: 100,
    damage: 3,
    mass: 0.8,
    density: 0.8,
    restitution: 0.6,
    throwable: false,         // Not throwable until wings break
    clickDamage: 0,
    flying: true,
    hitsToBreakWings: 2,      // Hits needed to make throwable
    projectileDamage: 2,      // Damage per particle shot
    projectileInterval: 2000, // ms between shots
    coinReward: 15
  }
};

/**
 * Get random value within range
 */
export const getRandomInRange = (range) => {
  const [min, max] = range;
  return min + Math.random() * (max - min);
};

/**
 * Get enemy config by type
 */
export const getEnemyConfig = (type) => {
  return ENEMY_TYPES[type] || ENEMY_TYPES.basic;
};

/**
 * Get all enemy type keys
 */
export const getEnemyTypes = () => Object.keys(ENEMY_TYPES);

export default ENEMY_TYPES;
