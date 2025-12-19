# Castle Defence React Game

A physics-based castle defense game built with React and Matter.js!

## Game Description

Defend your castle by dragging and launching enemies into the air! The harder they hit the ground, the more damage they take. Earn coins by defeating enemies and upgrade your castle between stages.

## Features

- **Physics-Based Combat**: Drag enemies and throw them - velocity-based damage system
- **Castle Defense**: Protect your castle on the right side of the screen
- **Enemy Waves**: Enemies spawn from the left and advance toward your castle
- **Upgrade System**:
  - **Basic Upgrades**: Max Health, Repair Speed
  - **Advanced Upgrades**: Archers, Lava Drop, Trebuchet
- **Stage Progression**: Survive waves of enemies across multiple stages
- **Explosion Effects**: Watch enemies explode like watermelons on high-impact deaths
- **Coin System**: Earn coins by defeating enemies to purchase upgrades

## How to Play

1. **Drag & Launch**: Click and drag on enemies to grab them, then release to launch them into the air
2. **Impact Damage**: The faster an enemy hits the ground, the more damage they take
3. **Protect Castle**: Don't let enemies reach your castle on the right
4. **Earn Coins**: Defeat enemies to earn coins (10 coins per enemy)
5. **Upgrade**: Click the "⚙️ Upgrades" button to access the upgrade menu
6. **Survive**: Defend through multiple stages with increasing difficulty

## Installation & Setup

### Prerequisites

- Node.js 20.19+ or 22.12+ (use nvm to switch versions)
- npm 8.0+

### Steps

1. **Switch to Node 20** (if using nvm):
   ```bash
   nvm use 20
   ```

2. **Install dependencies** (if not already done):
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Open in browser**: Navigate to `http://localhost:5173`

## Controls

- **Mouse**: Click and drag enemies to throw them
- **Upgrade Button**: Toggle upgrade menu (bottom center)

## Game Mechanics

### Damage System
- Enemies have 100 HP
- Damage = velocity × 2
- Velocity > 10 required for damage
- Death occurs when HP ≤ 0
- Explosion effect on death

### Upgrades

#### Basic Upgrades
- **Max Health** (+50 HP) - 💰50 coins
- **Repair Speed** - 💰30 coins

#### Advanced Upgrades
- **Archers** - 💰100 coins
- **Lava Drop** - 💰150 coins
- **Trebuchet** - 💰200 coins

## Tech Stack

- **React** - UI framework
- **Vite** - Build tool and dev server
- **Matter.js** - 2D physics engine
- **CSS3** - Styling and animations

## Project Structure

```
CastleDefenceReact/
├── src/
│   ├── components/
│   │   ├── Game.jsx          # Main game component
│   │   └── Game.css          # Game styles
│   ├── App.jsx               # Root component
│   ├── App.css              # App styles
│   ├── index.css            # Global styles
│   └── main.jsx             # Entry point
├── public/                  # Static assets
├── package.json            # Dependencies
└── README.md              # This file
```

## Future Enhancements

- [ ] Add different enemy types (bigger, faster, flying, ranged)
- [ ] Implement advanced upgrade functionality (archers, lava, trebuchet)
- [ ] Add sound effects and background music
- [ ] Wave system with increasing difficulty
- [ ] Save progress/high scores
- [ ] Mobile touch controls optimization
- [ ] Particle effects for various actions
- [ ] Enemy AI improvements
- [ ] Boss battles every few stages

## Development Notes

This is a prototype version built with React and Matter.js. The final version is planned to be developed in Godot Engine with more advanced features and polish.

## License

MIT

---

Enjoy defending your castle! 🏰⚔️
