# SpiritSpenderClient

Angular app to control the SpiritSpender. How to start it together with the simulated server: [README](../README.md).

| Command | Result |
| --- | --- |
| `npm start` | dev server on http://localhost:4200, uses the server on http://localhost:5000 |
| `npm test` | unit tests with Vitest |
| `npm run build` | build that uses the server on http://localhost:5000 |
| `npm run build:prod` | build for the machine, uses the server on http://spiritspender:5000 |

The addresses of the server are in `src/environments`.
