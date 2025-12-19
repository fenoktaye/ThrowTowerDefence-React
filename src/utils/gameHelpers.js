/**
 * Calculate damage based on impact velocity
 */
export const calculateDamage = (velocity, multiplier = 2.5) => {
  return Math.floor(velocity * multiplier);
};

/**
 * Get damage indicator style based on damage amount and type
 */
export const getDamageStyle = (damage, type = 'ground') => {
  if (type === 'castle') {
    return {
      color: '#FF0000',
      fontSize: '32px',
      fontWeight: 'bold'
    };
  }
  
  // Ground damage - color and size based on damage amount
  if (damage < 30) {
    return { color: '#00FF00', fontSize: '20px', fontWeight: 'bold' };
  } else if (damage < 60) {
    return { color: '#FFA500', fontSize: '28px', fontWeight: 'bold' };
  } else {
    return { color: '#FF0000', fontSize: '36px', fontWeight: 'bold' };
  }
};

/**
 * Create a damage indicator object
 */
export const createDamageIndicator = (x, y, damage, type = 'ground') => {
  return {
    id: Date.now() + Math.random(),
    x,
    y,
    damage,
    type,
    opacity: 1
  };
};

/**
 * Update enemy color based on health
 */
export const getEnemyColor = (health) => {
  return `rgb(${255 - health * 2}, ${health * 2}, 0)`;
};

/**
 * Upgrade costs configuration
 */
export const UPGRADE_COSTS = {
  maxHealth: 50,
  repairSpeed: 30,
  archers: 100,
  lavaDrop: 150,
  trebuchet: 200
};

/**
 * Default upgrades configuration
 */
export const DEFAULT_UPGRADES = {
  maxHealth: 100,
  repairSpeed: 1,
  archers: 0,
  lavaDrop: 0,
  trebuchet: 0
};

/**
 * Game constants
 */
export const GAME_CONFIG = {
  SPAWN_INTERVAL: 3000,
  SPAWN_DURATION: 10500,
  INITIAL_SPAWN_DELAY: 500,
  STUN_DURATION: 500,
  DAMAGE_INDICATOR_DURATION: 1000,
  EXPLOSION_DURATION: 1000,
  VELOCITY_THRESHOLD: 10,
  DAMAGE_MULTIPLIER: 2.5,
  CASTLE_DAMAGE: 5,
  COIN_REWARD: 10
};
