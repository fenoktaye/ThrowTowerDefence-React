import { useEffect, useRef } from 'react';
import Matter from 'matter-js';

const { Engine, Render, World, Runner, Mouse, MouseConstraint, Events } = Matter;

/**
 * Custom hook to initialize and manage the Matter.js physics engine
 */
export const useGameEngine = (sceneRef, gravity = 3) => {
  const engineRef = useRef(null);
  const renderRef = useRef(null);
  const runnerRef = useRef(null);
  const mouseConstraintRef = useRef(null);

  useEffect(() => {
    if (!sceneRef.current) return;

    // Create engine
    const engine = Engine.create({
      gravity: { x: 0, y: gravity }
    });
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

    // Setup mouse constraint
    const mouse = Mouse.create(render.canvas);
    const mouseConstraint = MouseConstraint.create(engine, {
      mouse: mouse,
      constraint: {
        stiffness: 1,
        render: { visible: true }
      }
    });
    render.mouse = mouse;
    mouseConstraintRef.current = mouseConstraint;
    World.add(engine.world, mouseConstraint);

    // Run engine and renderer
    const runner = Runner.create();
    runnerRef.current = runner;
    Runner.run(runner, engine);
    Render.run(render);

    // Cleanup
    return () => {
      Render.stop(render);
      Runner.stop(runner);
      World.clear(engine.world);
      Engine.clear(engine);
      render.canvas.remove();
      render.textures = {};
    };
  }, [sceneRef, gravity]);

  return {
    engineRef,
    renderRef,
    runnerRef,
    mouseConstraintRef
  };
};

export default useGameEngine;
