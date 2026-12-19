# Third-party notices

The local 3D renderer uses Three.js release r170 and OrbitControls:

- `web/vendor/three.module.js` — Three.js r170; original copyright header retained.
- `web/vendor/OrbitControls.js` — OrbitControls, with a local import from the bundled module.

Both are distributed under the upstream MIT license. See [the accompanying license](web/vendor/LICENSE-three.txt) and [the upstream r170 license](https://github.com/mrdoob/three.js/blob/r170/LICENSE). Their existing files are unchanged in this preparation.

GHC and Python are required to build and run EvacFlow; they are not bundled. Node.js and Playwright are optional testing tools and are not runtime dependencies.
