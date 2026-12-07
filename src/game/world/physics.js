// nav-grid constants, createPhysics and toVector3
import * as THREE from 'three';
import { worldBounds } from '../core/game-core.js';

var stepUpHeight = 0.42,
  navCellSize = 0.5,
  navGridMinX = -40,
  navGridMaxX = 31,
  navGridMinZ = -32,
  navGridMaxZ = 30,
  navGridWidth = Math.round((navGridMaxX - navGridMinX) / navCellSize),
  navGridDepth = Math.round((navGridMaxZ - navGridMinZ) / navCellSize),
  navObstacleMargin = 0.5;
export function createPhysics(game) {
  let collisionBoxes = [],
    navGridDirty = true,
    blockedCells = new Uint8Array(navGridWidth * navGridDepth),
    scratchVector = new THREE.Vector3(),
    physics = {
      boxes: collisionBoxes,
      bounds: { min: worldBounds.min.clone(), max: worldBounds.max.clone() },
      addBox(cornerA, cornerB, options = {}) {
        let firstCorner = toVector3(cornerA),
          secondCorner = toVector3(cornerB),
          box = {
            min: new THREE.Vector3(
              Math.min(firstCorner.x, secondCorner.x),
              Math.min(firstCorner.y, secondCorner.y),
              Math.min(firstCorner.z, secondCorner.z),
            ),
            max: new THREE.Vector3(
              Math.max(firstCorner.x, secondCorner.x),
              Math.max(firstCorner.y, secondCorner.y),
              Math.max(firstCorner.z, secondCorner.z),
            ),
            surface: options.surface || 'concrete',
            tag: options.tag || '',
            noNav: !!options.noNav,
            bulletOnly: !!options.bulletOnly,
            playerOnly: !!options.playerOnly,
          };
        return (collisionBoxes.push(box), (navGridDirty = true), box);
      },
      removeBox(box) {
        let boxIndex = collisionBoxes.indexOf(box);
        if (boxIndex >= 0) {
          collisionBoxes.splice(boxIndex, 1);
          navGridDirty = true;
        }
      },
      build() {
        rebuildNavGrid();
      },
      raycast(origin, direction, maxDistance = 500) {
        let remainingDistance = maxDistance,
          hitBox = null,
          hitAxis = -1,
          faceSign = 0,
          planeKind = 0,
          originX = origin.x,
          originY = origin.y,
          originZ = origin.z,
          directionX = direction.x,
          directionY = direction.y,
          directionZ = direction.z;
        if (directionY < -1e-6) {
          let groundDistance = (worldBounds.groundY - originY) / directionY;
          if (groundDistance > 0 && groundDistance < remainingDistance)
            if (originX + directionX * groundDistance <= worldBounds.quayX) {
              remainingDistance = groundDistance;
              planeKind = 1;
            } else {
              let seaDistance = (worldBounds.seaY - originY) / directionY;
              if (seaDistance > 0 && seaDistance < remainingDistance) {
                remainingDistance = seaDistance;
                planeKind = 2;
              }
            }
        }
        let inverseDirectionX = directionX === 0 ? 1 / 0 : 1 / directionX,
          inverseDirectionY = directionY === 0 ? 1 / 0 : 1 / directionY,
          inverseDirectionZ = directionZ === 0 ? 1 / 0 : 1 / directionZ;
        for (let boxIndex = 0; boxIndex < collisionBoxes.length; boxIndex++) {
          let candidateBox = collisionBoxes[boxIndex];
          if (candidateBox.playerOnly) continue;
          let slabMin = 0,
            slabMax = remainingDistance,
            hitAxisCandidate = -1,
            faceSignCandidate = 0,
            slabEntry,
            slabExit;
          if (directionX !== 0) {
            slabEntry = (candidateBox.min.x - originX) * inverseDirectionX;
            slabExit = (candidateBox.max.x - originX) * inverseDirectionX;
            let slabFaceSign = -1;
            if (slabEntry > slabExit) {
              let slabEntryBackup = slabEntry;
              slabEntry = slabExit;
              slabExit = slabEntryBackup;
              slabFaceSign = 1;
            }
            if (
              (slabEntry > slabMin &&
                ((slabMin = slabEntry), (hitAxisCandidate = 0), (faceSignCandidate = slabFaceSign)),
              slabExit < slabMax && (slabMax = slabExit),
              slabMin > slabMax)
            )
              continue;
          } else if (originX < candidateBox.min.x || originX > candidateBox.max.x) continue;
          if (directionY !== 0) {
            slabEntry = (candidateBox.min.y - originY) * inverseDirectionY;
            slabExit = (candidateBox.max.y - originY) * inverseDirectionY;
            let slabFaceSign = -1;
            if (slabEntry > slabExit) {
              let slabEntryBackup = slabEntry;
              slabEntry = slabExit;
              slabExit = slabEntryBackup;
              slabFaceSign = 1;
            }
            if (
              (slabEntry > slabMin &&
                ((slabMin = slabEntry), (hitAxisCandidate = 1), (faceSignCandidate = slabFaceSign)),
              slabExit < slabMax && (slabMax = slabExit),
              slabMin > slabMax)
            )
              continue;
          } else if (originY < candidateBox.min.y || originY > candidateBox.max.y) continue;
          if (directionZ !== 0) {
            slabEntry = (candidateBox.min.z - originZ) * inverseDirectionZ;
            slabExit = (candidateBox.max.z - originZ) * inverseDirectionZ;
            let slabFaceSign = -1;
            if (slabEntry > slabExit) {
              let slabEntryBackup = slabEntry;
              slabEntry = slabExit;
              slabExit = slabEntryBackup;
              slabFaceSign = 1;
            }
            if (
              (slabEntry > slabMin &&
                ((slabMin = slabEntry), (hitAxisCandidate = 2), (faceSignCandidate = slabFaceSign)),
              slabExit < slabMax && (slabMax = slabExit),
              slabMin > slabMax)
            )
              continue;
          } else if (originZ < candidateBox.min.z || originZ > candidateBox.max.z) continue;
          hitAxisCandidate < 0 ||
            ((remainingDistance = slabMin),
            (hitBox = candidateBox),
            (hitAxis = hitAxisCandidate),
            (faceSign = faceSignCandidate),
            (planeKind = 0));
        }
        if (!hitBox && !planeKind) return null;
        let hitPoint = new THREE.Vector3(
          originX + directionX * remainingDistance,
          originY + directionY * remainingDistance,
          originZ + directionZ * remainingDistance,
        );
        if (planeKind)
          return {
            dist: remainingDistance,
            point: hitPoint,
            normal: new THREE.Vector3(0, 1, 0),
            surface:
              planeKind === 2
                ? 'water'
                : game.level && game.level.groundSurfaceAt
                  ? game.level.groundSurfaceAt(hitPoint.x, hitPoint.z)
                  : 'concrete',
            box: null,
          };
        let hitNormal = new THREE.Vector3();
        return (
          hitNormal.setComponent(hitAxis, faceSign),
          { dist: remainingDistance, point: hitPoint, normal: hitNormal, surface: hitBox.surface, box: hitBox }
        );
      },
      lineOfSight(fromPoint, toPoint) {
        scratchVector.subVectors(toPoint, fromPoint);
        let distance = scratchVector.length();
        return distance < 1e-4
          ? true
          : (scratchVector.multiplyScalar(1 / distance), !physics.raycast(fromPoint, scratchVector, distance - 0.05));
      },
      groundHeight(queryX, queryZ, maxHeight = 50) {
        let surfaceHeight = queryX <= worldBounds.quayX ? worldBounds.groundY : worldBounds.seaY;
        for (let boxIndex = 0; boxIndex < collisionBoxes.length; boxIndex++) {
          let box = collisionBoxes[boxIndex];
          box.bulletOnly ||
            (queryX >= box.min.x &&
              queryX <= box.max.x &&
              queryZ >= box.min.z &&
              queryZ <= box.max.z &&
              box.max.y <= maxHeight &&
              box.max.y > surfaceHeight &&
              (surfaceHeight = box.max.y));
        }
        return surfaceHeight;
      },
      moveCapsule(position, velocity, deltaTime, radius = 0.32, capsuleHeight = 1.8, canStepUp = true) {
        let result = { onGround: false, hitWall: false, hitCeil: false, surface: 'concrete' },
          deltaX = velocity.x * deltaTime,
          deltaZ = velocity.z * deltaTime,
          substepCount = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaZ) / (radius * 0.6))),
          startY = position.y;
        for (let substepIndex = 0; substepIndex < substepCount; substepIndex++) {
          position.x += deltaX / substepCount;
          position.z += deltaZ / substepCount;
          for (let pushOutPass = 0; pushOutPass < 3; pushOutPass++) {
            let collided = false;
            for (let boxIndex = 0; boxIndex < collisionBoxes.length; boxIndex++) {
              let box = collisionBoxes[boxIndex];
              if (
                box.bulletOnly ||
                box.max.y <= position.y + (canStepUp ? stepUpHeight : 0.08) ||
                box.min.y >= position.y + capsuleHeight
              )
                continue;
              let closestX = Math.max(box.min.x, Math.min(box.max.x, position.x)),
                closestZ = Math.max(box.min.z, Math.min(box.max.z, position.z)),
                separationX = position.x - closestX,
                separationZ = position.z - closestZ,
                separationSquared = separationX * separationX + separationZ * separationZ;
              if (!(separationSquared >= radius * radius)) {
                if (separationSquared > 1e-10) {
                  let distance = Math.sqrt(separationSquared),
                    pushDistance = radius - distance;
                  separationX /= distance;
                  separationZ /= distance;
                  position.x += separationX * pushDistance;
                  position.z += separationZ * pushDistance;
                  let velocityAlongNormal = velocity.x * separationX + velocity.z * separationZ;
                  if (velocityAlongNormal < 0) {
                    velocity.x -= separationX * velocityAlongNormal;
                    velocity.z -= separationZ * velocityAlongNormal;
                  }
                } else {
                  let distanceToMinX = position.x - box.min.x,
                    distanceToMaxX = box.max.x - position.x,
                    distanceToMinZ = position.z - box.min.z,
                    distanceToMaxZ = box.max.z - position.z,
                    smallestGap = Math.min(distanceToMinX, distanceToMaxX, distanceToMinZ, distanceToMaxZ);
                  if (smallestGap === distanceToMinX) {
                    position.x = box.min.x - radius;
                    if (velocity.x > 0) {
                      velocity.x = 0;
                    }
                  } else if (smallestGap === distanceToMaxX) {
                    position.x = box.max.x + radius;
                    if (velocity.x < 0) {
                      velocity.x = 0;
                    }
                  } else if (smallestGap === distanceToMinZ) {
                    position.z = box.min.z - radius;
                    if (velocity.z > 0) {
                      velocity.z = 0;
                    }
                  } else {
                    position.z = box.max.z + radius;
                    if (velocity.z < 0) {
                      velocity.z = 0;
                    }
                  }
                }
                collided = true;
                result.hitWall = true;
              }
            }
            if (!collided) break;
          }
        }
        let targetY = position.y + velocity.y * deltaTime,
          supportMargin = radius * 0.7,
          supportHeight = position.x <= worldBounds.quayX + supportMargin ? worldBounds.groundY : -50,
          supportSurface = null,
          ceilingY = 1 / 0,
          stepLimitY = startY + (canStepUp ? stepUpHeight : 0.08) + 1e-4;
        for (let boxIndex = 0; boxIndex < collisionBoxes.length; boxIndex++) {
          let box = collisionBoxes[boxIndex];
          box.bulletOnly ||
            position.x + supportMargin < box.min.x ||
            position.x - supportMargin > box.max.x ||
            position.z + supportMargin < box.min.z ||
            position.z - supportMargin > box.max.z ||
            (box.max.y <= stepLimitY &&
              box.max.y > supportHeight &&
              ((supportHeight = box.max.y), (supportSurface = box.surface)),
            box.min.y >= startY + capsuleHeight - 0.05 && box.min.y < ceilingY && (ceilingY = box.min.y));
        }
        return (
          velocity.y > 0 && targetY + capsuleHeight > ceilingY
            ? ((position.y = ceilingY - capsuleHeight), (velocity.y = 0), (result.hitCeil = true))
            : targetY <= supportHeight
              ? ((position.y = supportHeight), velocity.y < 0 && (velocity.y = 0), (result.onGround = true))
              : canStepUp && velocity.y <= 0 && targetY - supportHeight < stepUpHeight
                ? ((position.y = supportHeight), (velocity.y = 0), (result.onGround = true))
                : (position.y = targetY),
          result.onGround &&
            (result.surface =
              supportSurface ||
              (game.level && game.level.groundSurfaceAt
                ? game.level.groundSurfaceAt(position.x, position.z)
                : 'concrete')),
          result
        );
      },
      nav: {
        cell: navCellSize,
        isWalkable(queryX, queryZ) {
          rebuildNavGridIfDirty();
          let cellIndex = cellIndexAt(queryX, queryZ);
          return cellIndex >= 0 && !blockedCells[cellIndex];
        },
        findPath(startPoint, goalPoint) {
          rebuildNavGridIfDirty();
          let startCell = nearestOpenCell(startPoint.x, startPoint.z),
            goalCell = nearestOpenCell(goalPoint.x, goalPoint.z);
          if (startCell < 0 || goalCell < 0) return null;
          if (startCell === goalCell) return [new THREE.Vector3(goalPoint.x, 0, goalPoint.z)];
          let cellPath = findPathCells(startCell, goalCell);
          if (!cellPath) return null;
          let waypoints = [],
            pathIndex = 0;
          for (; pathIndex < cellPath.length - 1; ) {
            let farthestIndex = pathIndex + 1;
            for (let scanIndex = cellPath.length - 1; scanIndex > pathIndex + 1; scanIndex--)
              if (clearLineBetweenCells(cellPath[pathIndex], cellPath[scanIndex])) {
                farthestIndex = scanIndex;
                break;
              }
            waypoints.push(pointAtCell(cellPath[farthestIndex]));
            pathIndex = farthestIndex;
          }
          return (
            cellIndexAt(goalPoint.x, goalPoint.z) === goalCell &&
              waypoints.length &&
              waypoints[waypoints.length - 1].set(goalPoint.x, 0, goalPoint.z),
            waypoints
          );
        },
        randomPoint(centrePoint, radius) {
          rebuildNavGridIfDirty();
          for (let attemptIndex = 0; attemptIndex < 24; attemptIndex++) {
            let angle = Math.random() * 6.2832,
              distance = Math.sqrt(Math.random()) * radius,
              candidateX = centrePoint.x + Math.cos(angle) * distance,
              candidateZ = centrePoint.z + Math.sin(angle) * distance,
              cellIndex = cellIndexAt(candidateX, candidateZ);
            if (cellIndex >= 0 && !blockedCells[cellIndex]) return new THREE.Vector3(candidateX, 0, candidateZ);
          }
          let centreCell = nearestOpenCell(centrePoint.x, centrePoint.z);
          return centreCell >= 0 ? pointAtCell(centreCell) : new THREE.Vector3(centrePoint.x, 0, centrePoint.z);
        },
        clearLine(startPoint, endPoint) {
          rebuildNavGridIfDirty();
          let startCell = cellIndexAt(startPoint.x, startPoint.z),
            endCell = cellIndexAt(endPoint.x, endPoint.z);
          return startCell >= 0 && endCell >= 0 && clearLineBetweenCells(startCell, endCell);
        },
        _grid: () => (
          rebuildNavGridIfDirty(),
          {
            blocked: blockedCells,
            w: navGridWidth,
            h: navGridDepth,
            minX: navGridMinX,
            minZ: navGridMinZ,
            cell: navCellSize,
          }
        ),
      },
    };
  function rebuildNavGridIfDirty() {
    if (navGridDirty) {
      rebuildNavGrid();
    }
  }
  function rebuildNavGrid() {
    blockedCells = new Uint8Array(navGridWidth * navGridDepth);
    navGridDirty = false;
    for (let box of collisionBoxes) {
      if (box.noNav || box.bulletOnly || box.max.y < stepUpHeight + 0.05 || box.min.y > 1.5) continue;
      let minColumn = Math.max(0, Math.floor((box.min.x - navObstacleMargin - navGridMinX) / navCellSize)),
        maxColumn = Math.min(navGridWidth - 1, Math.floor((box.max.x + navObstacleMargin - navGridMinX) / navCellSize)),
        minRow = Math.max(0, Math.floor((box.min.z - navObstacleMargin - navGridMinZ) / navCellSize)),
        maxRow = Math.min(navGridDepth - 1, Math.floor((box.max.z + navObstacleMargin - navGridMinZ) / navCellSize));
      for (let row = minRow; row <= maxRow; row++)
        for (let column = minColumn; column <= maxColumn; column++) blockedCells[row * navGridWidth + column] = 1;
    }
    for (let rowIndex = 0; rowIndex < navGridDepth; rowIndex++)
      for (let columnIndex = 0; columnIndex < navGridWidth; columnIndex++) {
        if (
          navGridMinX + (columnIndex + 0.5) * navCellSize > worldBounds.quayX - navObstacleMargin ||
          columnIndex === 0 ||
          rowIndex === 0 ||
          columnIndex === navGridWidth - 1 ||
          rowIndex === navGridDepth - 1
        ) {
          blockedCells[rowIndex * navGridWidth + columnIndex] = 1;
        }
      }
  }
  function cellIndexAt(positionX, positionZ) {
    let column = Math.floor((positionX - navGridMinX) / navCellSize),
      row = Math.floor((positionZ - navGridMinZ) / navCellSize);
    return column < 0 || row < 0 || column >= navGridWidth || row >= navGridDepth ? -1 : row * navGridWidth + column;
  }
  function pointAtCell(cellIndex) {
    return new THREE.Vector3(
      navGridMinX + ((cellIndex % navGridWidth) + 0.5) * navCellSize,
      0,
      navGridMinZ + (Math.floor(cellIndex / navGridWidth) + 0.5) * navCellSize,
    );
  }
  function nearestOpenCell(positionX, positionZ) {
    let column = Math.floor((positionX - navGridMinX) / navCellSize),
      row = Math.floor((positionZ - navGridMinZ) / navCellSize);
    if (
      ((column = Math.max(0, Math.min(navGridWidth - 1, column))),
      (row = Math.max(0, Math.min(navGridDepth - 1, row))),
      !blockedCells[row * navGridWidth + column])
    )
      return row * navGridWidth + column;
    for (let ringRadius = 1; ringRadius <= 12; ringRadius++) {
      let foundCell = -1,
        bestSquaredDistance = 1e9;
      for (let rowOffset = -ringRadius; rowOffset <= ringRadius; rowOffset++)
        for (let columnOffset = -ringRadius; columnOffset <= ringRadius; columnOffset++) {
          if (Math.max(Math.abs(columnOffset), Math.abs(rowOffset)) !== ringRadius) continue;
          let candidateColumn = column + columnOffset,
            candidateRow = row + rowOffset;
          if (
            !(
              candidateColumn < 0 ||
              candidateRow < 0 ||
              candidateColumn >= navGridWidth ||
              candidateRow >= navGridDepth
            ) &&
            !blockedCells[candidateRow * navGridWidth + candidateColumn]
          ) {
            let squaredDistance = columnOffset * columnOffset + rowOffset * rowOffset;
            if (squaredDistance < bestSquaredDistance) {
              bestSquaredDistance = squaredDistance;
              foundCell = candidateRow * navGridWidth + candidateColumn;
            }
          }
        }
      if (foundCell >= 0) return foundCell;
    }
    return -1;
  }
  function clearLineBetweenCells(startCell, endCell) {
    let column = startCell % navGridWidth,
      row = Math.floor(startCell / navGridWidth),
      targetColumn = endCell % navGridWidth,
      targetRow = Math.floor(endCell / navGridWidth),
      deltaColumn = Math.abs(targetColumn - column),
      deltaRow = Math.abs(targetRow - row),
      columnStep = column < targetColumn ? 1 : -1,
      rowStep = row < targetRow ? 1 : -1,
      errorTerm = deltaColumn - deltaRow;
    for (let iteration = 0; iteration < 600; iteration++) {
      if (blockedCells[row * navGridWidth + column]) return false;
      if (column === targetColumn && row === targetRow) return true;
      let doubleError = 2 * errorTerm;
      if (doubleError > -deltaRow && doubleError < deltaColumn) {
        if (
          blockedCells[row * navGridWidth + column + columnStep] ||
          blockedCells[(row + rowStep) * navGridWidth + column]
        )
          return false;
        errorTerm += deltaColumn - deltaRow;
        column += columnStep;
        row += rowStep;
      } else {
        if (doubleError > -deltaRow) {
          errorTerm -= deltaRow;
          column += columnStep;
        } else {
          errorTerm += deltaColumn;
          row += rowStep;
        }
      }
    }
    return false;
  }
  let gScores = new Float32Array(navGridWidth * navGridDepth),
    cameFrom = new Int32Array(navGridWidth * navGridDepth),
    openStamps = new Uint32Array(navGridWidth * navGridDepth),
    closedStamps = new Uint32Array(navGridWidth * navGridDepth),
    searchStamp = 0,
    openHeap = [],
    openHeapPriorities = [];
  function pushHeapEntry(cellIndex, priority) {
    let heapIndex = openHeap.length;
    for (openHeap.push(cellIndex), openHeapPriorities.push(priority); heapIndex > 0; ) {
      let parentIndex = (heapIndex - 1) >> 1;
      if (openHeapPriorities[parentIndex] <= priority) break;
      openHeap[heapIndex] = openHeap[parentIndex];
      openHeapPriorities[heapIndex] = openHeapPriorities[parentIndex];
      heapIndex = parentIndex;
    }
    openHeap[heapIndex] = cellIndex;
    openHeapPriorities[heapIndex] = priority;
  }
  function popHeapCell() {
    let topCell = openHeap[0],
      lastCell = openHeap.pop(),
      lastPriority = openHeapPriorities.pop(),
      heapSize = openHeap.length;
    if (heapSize) {
      let slotIndex = 0;
      for (;;) {
        let childIndex = 2 * slotIndex + 1;
        if (
          childIndex >= heapSize ||
          (childIndex + 1 < heapSize &&
            openHeapPriorities[childIndex + 1] < openHeapPriorities[childIndex] &&
            childIndex++,
          openHeapPriorities[childIndex] >= lastPriority)
        )
          break;
        openHeap[slotIndex] = openHeap[childIndex];
        openHeapPriorities[slotIndex] = openHeapPriorities[childIndex];
        slotIndex = childIndex;
      }
      openHeap[slotIndex] = lastCell;
      openHeapPriorities[slotIndex] = lastPriority;
    }
    return topCell;
  }
  function findPathCells(startCell, goalCell) {
    searchStamp++;
    openHeap.length = 0;
    openHeapPriorities.length = 0;
    let goalColumn = goalCell % navGridWidth,
      goalRow = Math.floor(goalCell / navGridWidth),
      heuristicAt = (cellIndex) => {
        let columnDistance = Math.abs((cellIndex % navGridWidth) - goalColumn),
          rowDistance = Math.abs(Math.floor(cellIndex / navGridWidth) - goalRow);
        return columnDistance + rowDistance + (1.4142 - 2) * Math.min(columnDistance, rowDistance);
      };
    gScores[startCell] = 0;
    openStamps[startCell] = searchStamp;
    cameFrom[startCell] = -1;
    pushHeapEntry(startCell, heuristicAt(startCell));
    let expandedCount = 0;
    for (; openHeap.length; ) {
      let currentCell = popHeapCell();
      if (currentCell === goalCell) break;
      if (closedStamps[currentCell] === searchStamp) continue;
      if (((closedStamps[currentCell] = searchStamp), ++expandedCount > 9e3)) return null;
      let currentColumn = currentCell % navGridWidth,
        currentRow = Math.floor(currentCell / navGridWidth);
      for (let rowOffset = -1; rowOffset <= 1; rowOffset++)
        for (let columnOffset = -1; columnOffset <= 1; columnOffset++) {
          if (!columnOffset && !rowOffset) continue;
          let neighbourColumn = currentColumn + columnOffset,
            neighbourRow = currentRow + rowOffset;
          if (
            neighbourColumn < 0 ||
            neighbourRow < 0 ||
            neighbourColumn >= navGridWidth ||
            neighbourRow >= navGridDepth
          )
            continue;
          let neighbourCell = neighbourRow * navGridWidth + neighbourColumn;
          if (
            blockedCells[neighbourCell] ||
            closedStamps[neighbourCell] === searchStamp ||
            (columnOffset &&
              rowOffset &&
              (blockedCells[currentRow * navGridWidth + neighbourColumn] ||
                blockedCells[neighbourRow * navGridWidth + currentColumn]))
          )
            continue;
          let tentativeScore = gScores[currentCell] + (columnOffset && rowOffset ? 1.4142 : 1);
          if (openStamps[neighbourCell] !== searchStamp || tentativeScore < gScores[neighbourCell]) {
            gScores[neighbourCell] = tentativeScore;
            openStamps[neighbourCell] = searchStamp;
            cameFrom[neighbourCell] = currentCell;
            pushHeapEntry(neighbourCell, tentativeScore + heuristicAt(neighbourCell));
          }
        }
    }
    if (openStamps[goalCell] !== searchStamp) return null;
    let reversedPath = [];
    for (let walkCell = goalCell; walkCell !== -1; walkCell = cameFrom[walkCell]) reversedPath.push(walkCell);
    return (reversedPath.reverse(), reversedPath);
  }
  return physics;
}
function toVector3(value) {
  return value.isVector3 ? value.clone() : new THREE.Vector3(value[0], value[1], value[2]);
}
