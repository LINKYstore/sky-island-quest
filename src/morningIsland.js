import {Vector3} from 'three';

export const morning = {
  ice: new Vector3(.35, 2.82, 3.05),
  elder: new Vector3(-3.45, 0, 4.75),
  nest: new Vector3(3.2, .12, 5.85),
  boardZ: -4.6,
  bridgeZ: -20,
  crystal: new Vector3(.8, 7.75, -19.6),
  altars: [[-5.05, .85], [-1.8, -1.75], [1.85, -2.05], [5.15, .65]],
  trees: [
    {x:-7, z:5.35, scale:.77, kind:'oak'},
    {x:7.1, z:4.45, scale:.73, kind:'oak'},
    {x:-4.95, z:10.35, scale:.54, kind:'bush'},
    {x:4.9, z:10.1, scale:.59, kind:'bush'},
  ],
};
