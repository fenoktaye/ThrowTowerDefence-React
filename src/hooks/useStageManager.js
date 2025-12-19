import { useState, useCallback, useRef } from 'react';
import { getStageConfig, getTotalEnemyCount, createSpawnQueue, getStageMilestone } from '../config/StageConfig';

/**
 * Hook to manage stage progression
 */
export const useStageManager = () => {
  const [stage, setStage] = useState(1);
  const [stageState, setStageState] = useState('playing'); // 'playing', 'complete', 'starting'
  const [enemiesDefeated, setEnemiesDefeated] = useState(0);
  const [enemiesSpawned, setEnemiesSpawned] = useState(0);
  const [totalEnemies, setTotalEnemies] = useState(0);
  const [milestone, setMilestone] = useState(null);
  
  const spawnQueueRef = useRef([]);
  const stageConfigRef = useRef(null);
  const totalEnemiesRef = useRef(0); // Keep ref for callbacks

  // Initialize or reset stage
  const initStage = useCallback((stageNumber) => {
    const config = getStageConfig(stageNumber);
    stageConfigRef.current = config;
    
    const queue = createSpawnQueue(config);
    spawnQueueRef.current = [...queue]; // Create fresh copy
    
    const total = getTotalEnemyCount(config);
    totalEnemiesRef.current = total;
    setTotalEnemies(total);
    setEnemiesDefeated(0);
    setEnemiesSpawned(0);
    setStageState('playing');
    
    console.log('Stage initialized:', stageNumber, 'Total enemies:', total, 'Queue:', queue);
    
    // Check for milestone
    const milestoneMsg = getStageMilestone(stageNumber);
    if (milestoneMsg) {
      setMilestone(milestoneMsg);
      setTimeout(() => setMilestone(null), 3000);
    }
    
    return config;
  }, []);

  // Get next enemy type from queue
  const getNextEnemyType = useCallback(() => {
    if (spawnQueueRef.current.length === 0) return null;
    setEnemiesSpawned(prev => prev + 1);
    return spawnQueueRef.current.shift();
  }, []);

  // Check if more enemies to spawn
  const hasMoreEnemies = useCallback(() => {
    return spawnQueueRef.current.length > 0;
  }, []);

  // Record enemy defeat
  const onEnemyDefeated = useCallback(() => {
    setEnemiesDefeated(prev => {
      const newCount = prev + 1;
      console.log('Enemy defeated:', newCount, '/', totalEnemiesRef.current);
      // Check if stage complete using ref for current value
      if (newCount >= totalEnemiesRef.current && spawnQueueRef.current.length === 0) {
        console.log('Stage complete!');
        setStageState('complete');
      }
      return newCount;
    });
  }, []); // No dependencies - use refs

  // Advance to next stage
  const nextStage = useCallback(() => {
    const newStage = stage + 1;
    setStage(newStage);
    initStage(newStage);
  }, [stage, initStage]);

  // Get current spawn interval
  const getSpawnInterval = useCallback(() => {
    return stageConfigRef.current?.spawnInterval || 3000;
  }, []);

  // Get progress percentage
  const getProgress = useCallback(() => {
    if (totalEnemies === 0) return 0;
    return Math.floor((enemiesDefeated / totalEnemies) * 100);
  }, [enemiesDefeated, totalEnemies]);

  return {
    stage,
    stageState,
    enemiesDefeated,
    enemiesSpawned,
    totalEnemies,
    milestone,
    initStage,
    getNextEnemyType,
    hasMoreEnemies,
    onEnemyDefeated,
    nextStage,
    getSpawnInterval,
    getProgress,
    setStageState
  };
};

export default useStageManager;
