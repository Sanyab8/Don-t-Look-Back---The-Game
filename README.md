DON'T LOOK BACK
Darkness is your enemy. Your flashlight is your only defense.





Overview 
[DON'T LOOK BACK](https://sanyab8.github.io/Don-t-Look-Back---The-Game/) 
is a browser-based 2D psychological survival horror game built with vanilla JavaScript, HTML5 Canvas, CSS, and the Web Audio API, without external game engines or libraries.

Explore a dark environment, collect three keys, and unlock the exit while being pursued by a monster. Your flashlight temporarily immobilizes the monster, but walls obstruct the light, and looking away allows it to resume its pursuit. A proximity-based heartbeat intensifies as danger approaches.

The project explores how data structures, graph algorithms, mathematics, computer graphics, and real-time state management can be applied to interactive software.
[Click to Play the Game](https://sanyab8.github.io/Don-t-Look-Back---The-Game/) 
[Gameplay](project13.png) -->Gameplay
1. Press Enter to start the game.
2. Navigate the environment using WASD.
3. Aim the flashlight with your mouse to keep the monster away.
4. Collect all three keys to unlock the exit.
5. Reach the exit before the monster catches you.
6. Press R after the victory or defeat screen to retry.
Controls
Input	Action
W	Move up
A	Move left
S	Move down
D	Move right
Mouse	Aim flashlight
Enter	Start game
R	Restart after winning or losing
Note: The game is designed for desktop keyboard and mouse input and contains an animated jumpscare.
Features
- Enemy AI: Hybrid direct pursuit and breadth-first search (BFS) navigation around obstacles.
- Dynamic lighting: A directional flashlight with 101 sampled rays, wall occlusion, and radial light attenuation.
- Light-sensitive enemy: The monster stops when its center is within the flashlight cone and its line of sight is unobstructed.
- Collision detection: Axis-aligned bounding-box (AABB) checks for walls, collectibles, the exit, and enemy contact.
- Procedural audio: A synthesized heartbeat that accelerates as the monster approaches.
- Smooth rotation: Character orientation calculated using trigonometry and angular interpolation.
- Inventory and progression: Three collectible keys and a color-coded exit that unlocks when all keys are collected.
- Game states: Start menu, active gameplay, animated jumpscare, defeat, victory, and restart.
- Rendering optimization: Shared flashlight geometry avoids calculating the same rays twice per frame.
Technical Architecture
```mermaid
flowchart TD
    A[Keyboard and mouse input] --> B[Game loop]
    B --> C[Player movement and collision]
    C --> D[Collect keys]
    D --> E[Monster AI]
    E --> F[Win and loss checks]
    F --> G[Heartbeat update]
    G --> H[Canvas rendering]
    H --> I[Next animation frame or end screen]
    I --> B
```
The game uses requestAnimationFrame() to schedule updates and rendering. Input events update shared keyboard and mouse state, while gameplay functions handle movement, collisions, enemy behavior, and progression.
1. Enemy AI and Pathfinding
The monster uses two navigation strategies:
- Direct pursuit: If a sampled collision-free path to the player exists, move directly toward the player using a normalized direction vector.
- BFS pathfinding: Otherwise, search a grid representation of the environment and follow the resulting waypoints.
The 800 × 500 canvas is divided into 20-pixel cells, creating a 40 × 25 navigation grid. BFS explores up to eight neighboring cells and checks diagonal movement to reduce corner cutting.
Data structure	Purpose
Queue	Explore grid cells in breadth-first order
Set	Track visited cells and prevent repeated exploration
Map	Store parent cells for path reconstruction
Array	Store the reconstructed path and its waypoints
BFS finds a minimum-edge path in the unweighted grid, rather than necessarily the shortest Euclidean-distance route. Standard BFS has O(V + E) time complexity and O(V) auxiliary space; this implementation uses JavaScript array shift() for queue removal, which can add overhead.
2. Raycasting and Dynamic Lighting
The flashlight direction is computed from the player center and mouse position using Math.atan2().
- Maximum range: 170 pixels
- Half-angle: π/7 radians (approximately 25.7°)
- Total cone angle: approximately 51.4°
- Angular intervals: 100, producing 101 sampled rays
Each ray advances in one-pixel increments until it intersects a wall or reaches its maximum range. The resulting endpoints form a visibility polygon.

The Canvas even-odd fill rule creates a dark overlay with a flashlight-shaped opening. A radial gradient adds distance-based attenuation. A separate line-of-sight check prevents the monster from freezing when a wall blocks the flashlight.
3. Vector Mathematics and Rotation
Enemy movement uses normalized displacement vectors:
dx = targetX - monsterX
dy = targetY - monsterY
distance = sqrt(dx² + dy²)

directionX = dx / distance
directionY = dy / distance
The direction is multiplied by the monster's movement speed. Movement is capped at the remaining distance to avoid overshooting a waypoint, and a near-zero-distance check prevents division by zero.

Player rotation uses angular interpolation and wraps the angle difference with atan2(sin(angle), cos(angle)) to avoid unnecessarily long rotations across the ±π boundary.
4. Collision Detection
AABB collision detection determines whether two rectangular hitboxes overlap:
return (
    x < wall.x + wall.width &&
    x + size > wall.x &&
    y < wall.y + wall.height &&
    y + size > wall.y
);
Movement is checked before position updates. The monster's horizontal and vertical movement are evaluated separately, allowing it to move along obstacles when possible.
5. Procedural Heartbeat Audio
The Web Audio API generates heartbeat sounds at runtime using a sine-wave oscillator and a gain envelope, rather than prerecorded audio assets.
interval = clamp(distance × 4, 200, 1000) milliseconds
The heartbeat interval decreases as the monster approaches, producing approximately 60–300 pulses per minute. Each pulse uses a 60 Hz oscillator with a short exponential volume decay. Audio playback is activated through keyboard interaction to accommodate browser autoplay restrictions.
6. Game State Management
The game tracks start, victory, defeat, and restart eligibility separately. The restart function resets player and monster positions, collected keys, pathfinding state, rotation, and animation counters.

A dedicated canRestart flag prevents restarting while the jumpscare animation still has frames scheduled, avoiding duplicate game loops.
Performance Optimization
The darkness overlay and radial gradient originally required separate flashlight ray calculations. The game now computes flashlight endpoints once per rendered frame and passes them to both rendering functions.
const points = getFlashlightPoints();
drawdark(points);
drawLightFade(points);
This reduces rendering-related flashlight raycasts from 202 to 101 per frame, a 50% reduction in those ray calculations. The monster's separate visibility check is not included in this figure. Overall frame-rate improvements have not been benchmarked.
Technology Stack
Technology	Usage
JavaScript (ES6+)	Game logic, algorithms, input and state management
HTML5 Canvas API	Real-time 2D graphics, lighting and animation
CSS3	Page layout and visual styling
Web Audio API	Runtime sound synthesis
Git / GitHub	Version control and project hosting
Getting Started
Prerequisites
- A modern desktop browser with Canvas and Web Audio API support
- Keyboard and mouse
- No npm packages or build tools required
Run locally
Download or clone this repository using the URL from GitHub's Code menu, then open index.html in your browser.

Alternatively, from the project directory, start a local server using Python:
python -m http.server 8000
Open http://localhost:8000 in your browser.
Project structure
DontLookBack/
├── index.html     # Canvas and page structure
├── style.css      # Page styling
├── game.js        # Game logic, AI, rendering and audio
└── README.md      # Project documentation
Testing
Recommended manual checks before releasing a build:
- [ ] Player movement and wall collisions
- [ ] Monster navigation around obstacles
- [ ] Monster freezes in unobstructed flashlight light
- [ ] Walls block light and enemy visibility
- [ ] All keys can be collected and the exit unlocks
- [ ] Victory and defeat screens appear correctly
- [ ] Heartbeat responds to distance
- [ ] Restart resets inventory, positions, and AI state
- [ ] Repeated restarts do not create duplicate game loops
Current Limitations
- V1.0 uses a fixed map, key positions, and monster starting position.
- Movement and jumpscare animation are frame-based, so their timing may vary across refresh rates.
- Grid discretization and sampled raycasting can introduce navigation or lighting edge cases.
- Collision hitboxes are rectangular even though characters are drawn as circles.
- Mobile and touch controls are not currently implemented.
Roadmap — V2.0
- [ ] Procedurally generated wall layouts
- [ ] Randomized key placement on new levels
- [ ] Randomized, collision-free monster spawning on every attempt
- [ ] BFS-based validation of key and exit reachability
- [ ] Minimum safe distance between player and monster spawns
- [ ] Persistent level layouts across retries
- [ ] Separate options to retry the same level or generate a new one
- [ ] Automated stress testing of generated maps
- [ ] Frame-rate-independent movement and animation
The planned replay system will preserve walls and key positions when retrying the current level, while randomizing the monster's starting position on every attempt. Generating a new level will create a new layout and key configuration.
Learning Outcomes
This project demonstrates the practical application of:
- Graph traversal and shortest-path reconstruction
- Queues, sets, maps, and arrays
- Vector normalization and trigonometry
- Real-time rendering and geometric visibility
- Collision detection and state management
- Procedural audio synthesis
- Performance optimization and debugging
Author
Sanya Bhatia

Developed as a personal computer science and software engineering project exploring the intersection of algorithms, computer graphics, and interactive game development.