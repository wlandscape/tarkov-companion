/**
 * The passage under the hill in the south of Lighthouse. The drawing of the map
 * leaves it out, so it was drawn for this site, in the units of that file. The
 * places of 24 things in the game data lie inside of it, and its rooms were
 * compared with the newest maps in the English wiki.
 */
const rooms = [
  // The room at the end of the road, and the one where it can be left.
  'M560 1311 585 1318 581 1334 556 1328Z',
  'M572 1307 581 1309 580 1314 571 1312Z',
  // Two long corridors with a short one between them.
  'M567 1330 607 1344 606 1349 564 1338Z',
  'M595 1346 599 1347 594 1366 590 1366Z',
  'M590 1365 625 1374 622 1379 589 1370Z',
  'M626 1372 634 1377 631 1384 621 1379Z',
  'M636 1374 641 1377 625 1406 620 1403Z',
  // The hall before the stairs to the south road.
  'M632 1394 655 1407 657 1404 690 1423 687 1429 673 1420 669 1425 626 1402Z',
];
export const sideTunnel =
  '<g id="Side_Tunnel">' +
  '<path class="floor shadow" d="' +
  rooms.join('') +
  '"/>' +
  '<path class="building" d="M657.2 1408.8 670.6 1416.9 669.5 1419.1 655.7 1411.3Z"/>' +
  '<path class="stairs" d="M690.2 1423.7 697.5 1428.8 695.7 1431.4 687.9 1427.8Z"/>' +
  '</g>';
