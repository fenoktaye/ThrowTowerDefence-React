/**
 * Stage Configuration
 * Defines enemy composition for each stage
 */

/**
 * Generate stage config
 * @param {number} stageNumber - current stage (1-based)
 * @returns {object} stage configuration
 */
export const getStageConfig = (stageNumber) => {
  const stage = {
    stage: stageNumber,
    enemies: [],
    spawnInterval: Math.max(1500, 3000 - stageNumber * 50), // Gets faster over time
  };

  // Base enemy count increases with stage
  const baseCount = 5 + Math.floor(stageNumber * 1.5);

  // Stages 1-4: Basic enemies only
  if (stageNumber <= 4) {
    stage.enemies = [
      { type: 'basic', count: baseCount }
    ];
  }
  // Stages 5-9: Introduce Mid enemies
  else if (stageNumber <= 9) {
    const midCount = Math.floor((stageNumber - 4) * 1.5);
    stage.enemies = [
      { type: 'basic', count: baseCount - midCount },
      { type: 'mid', count: midCount }
    ];
  }
  // Stages 10-14: Introduce Fast enemies
  else if (stageNumber <= 14) {
    const midCount = Math.floor(baseCount * 0.25);
    const fastCount = Math.floor((stageNumber - 9) * 1.5);
    stage.enemies = [
      { type: 'basic', count: baseCount - midCount - fastCount },
      { type: 'mid', count: midCount },
      { type: 'fast', count: fastCount }
    ];
  }
  // Stages 15-19: Introduce Big enemies
  else if (stageNumber <= 19) {
    const midCount = Math.floor(baseCount * 0.2);
    const fastCount = Math.floor(baseCount * 0.2);
    const bigCount = Math.floor((stageNumber - 14) * 0.5) + 1;
    stage.enemies = [
      { type: 'basic', count: baseCount - midCount - fastCount - bigCount },
      { type: 'mid', count: midCount },
      { type: 'fast', count: fastCount },
      { type: 'big', count: bigCount }
    ];
  }
  // Stages 20+: All enemy types including Flying
  else {
    const midCount = Math.floor(baseCount * 0.15);
    const fastCount = Math.floor(baseCount * 0.2);
    const bigCount = Math.floor(baseCount * 0.1);
    const flyingCount = Math.floor((stageNumber - 19) * 0.5) + 1;
    stage.enemies = [
      { type: 'basic', count: baseCount - midCount - fastCount - bigCount - flyingCount },
      { type: 'mid', count: midCount },
      { type: 'fast', count: fastCount },
      { type: 'big', count: bigCount },
      { type: 'flying', count: flyingCount }
    ];
  }

  // Ensure no negative counts
  stage.enemies = stage.enemies.map(e => ({
    ...e,
    count: Math.max(0, e.count)
  })).filter(e => e.count > 0);

  return stage;
};

/**
 * Get total enemy count for a stage
 */
export const getTotalEnemyCount = (stageConfig) => {
  return stageConfig.enemies.reduce((sum, e) => sum + e.count, 0);
};

/**
 * Create spawn queue from stage config
 * Returns shuffled array of enemy types to spawn
 */
export const createSpawnQueue = (stageConfig) => {
  const queue = [];
  
  stageConfig.enemies.forEach(({ type, count }) => {
    for (let i = 0; i < count; i++) {
      queue.push(type);
    }
  });

  // Shuffle the queue for variety
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }

  return queue;
};

/**
 * Stage milestone messages
 */
export const getStageMilestone = (stageNumber) => {
  if (stageNumber === 5) return '🆕 Mid enemies appear!';
  if (stageNumber === 10) return '🆕 Fast enemies appear!';
  if (stageNumber === 15) return '🆕 Big enemies appear! (Click to damage)';
  if (stageNumber === 20) return '🆕 Flying enemies appear!';
  if (stageNumber % 10 === 0) return `🏆 Stage ${stageNumber} milestone!`;
  return null;
};

export default getStageConfig;
