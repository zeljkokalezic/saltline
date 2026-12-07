// clutter prop geometry toolkit
import * as THREE from 'three';
import { createSeededRandom, cylinderGeometry, mergeGeometriesList, transformGeometry } from '../core/game-core.js';
import { propSizes } from './registry-and-builders.js';

export var piRadians = Math.PI,
  halfPiRadians = Math.PI / 2,
  duplicateClamp = (value, min, max) => Math.min(max, Math.max(min, value));
function latticeNoiseHash(cellX, cellY, cellZ) {
  let hash = Math.imul(cellX, 374761393) ^ Math.imul(cellY, 668265263) ^ Math.imul(cellZ, 2147483647);
  return ((hash = Math.imul(hash ^ (hash >>> 13), 1274126177)), ((hash ^ (hash >>> 16)) >>> 0) / 4294967296);
}
export function valueNoise3D(posX, posY = 0, posZ = 0) {
  let cellX = Math.floor(posX),
    cellY = Math.floor(posY),
    cellZ = Math.floor(posZ),
    fracX = posX - cellX,
    fracY = posY - cellY,
    fracZ = posZ - cellZ;
  fracX = fracX * fracX * (3 - 2 * fracX);
  fracY = fracY * fracY * (3 - 2 * fracY);
  fracZ = fracZ * fracZ * (3 - 2 * fracZ);
  let mix = (startValue, endValue, fraction) => startValue + (endValue - startValue) * fraction;
  return mix(
    mix(
      mix(latticeNoiseHash(cellX, cellY, cellZ), latticeNoiseHash(cellX + 1, cellY, cellZ), fracX),
      mix(latticeNoiseHash(cellX, cellY + 1, cellZ), latticeNoiseHash(cellX + 1, cellY + 1, cellZ), fracX),
      fracY,
    ),
    mix(
      mix(latticeNoiseHash(cellX, cellY, cellZ + 1), latticeNoiseHash(cellX + 1, cellY, cellZ + 1), fracX),
      mix(latticeNoiseHash(cellX, cellY + 1, cellZ + 1), latticeNoiseHash(cellX + 1, cellY + 1, cellZ + 1), fracX),
      fracY,
    ),
    fracZ,
  );
}
function bufferGeometryFromArrays(positions, normals, uvs, indices) {
  let geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3)),
    normals && geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3)),
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2)),
    indices && geometry.setIndex(indices),
    normals || geometry.computeVertexNormals(),
    geometry
  );
}
export function latheGeometryFromProfile(profile, radialSegments = 16) {
  let pointCount = profile.length,
    positions = [],
    normals = [],
    uvs = [],
    indices = [],
    normalRadial = [],
    normalAxial = [],
    arcLengths = [],
    maxRadius = 0,
    runningArcLength = 0;
  for (let profileIndex = 0; profileIndex < pointCount; profileIndex++) {
    let tangentRadial = 0,
      tangentAxial = 0;
    if (profileIndex > 0) {
      let radialDelta = profile[profileIndex][0] - profile[profileIndex - 1][0],
        axialDelta = profile[profileIndex][1] - profile[profileIndex - 1][1],
        segmentLength = Math.hypot(radialDelta, axialDelta);
      if (segmentLength > 1e-6) {
        tangentRadial += radialDelta / segmentLength;
        tangentAxial += axialDelta / segmentLength;
        runningArcLength += segmentLength;
      }
    }
    if (profileIndex < pointCount - 1) {
      let nextRadialDelta = profile[profileIndex + 1][0] - profile[profileIndex][0],
        nextAxialDelta = profile[profileIndex + 1][1] - profile[profileIndex][1],
        nextSegmentLength = Math.hypot(nextRadialDelta, nextAxialDelta);
      if (nextSegmentLength > 1e-6) {
        tangentRadial += nextRadialDelta / nextSegmentLength;
        tangentAxial += nextAxialDelta / nextSegmentLength;
      }
    }
    let tangentLength = Math.hypot(tangentRadial, tangentAxial) || 1;
    normalRadial.push(tangentAxial / tangentLength);
    normalAxial.push(-tangentRadial / tangentLength);
    arcLengths.push(runningArcLength);
    maxRadius = Math.max(maxRadius, profile[profileIndex][0]);
  }
  for (let profileIndex = 0; profileIndex < pointCount; profileIndex++)
    for (let segmentIndex = 0; segmentIndex <= radialSegments; segmentIndex++) {
      let angle = (segmentIndex / radialSegments) * piRadians * 2,
        cosAngle = Math.cos(angle),
        sinAngle = Math.sin(angle);
      positions.push(
        profile[profileIndex][0] * cosAngle,
        profile[profileIndex][1],
        profile[profileIndex][0] * sinAngle,
      );
      normals.push(
        normalRadial[profileIndex] * cosAngle,
        normalAxial[profileIndex],
        normalRadial[profileIndex] * sinAngle,
      );
      uvs.push((segmentIndex / radialSegments) * piRadians * 2 * maxRadius, arcLengths[profileIndex]);
    }
  for (let profileIndex = 0; profileIndex < pointCount - 1; profileIndex++)
    if (
      !(
        Math.hypot(
          profile[profileIndex + 1][0] - profile[profileIndex][0],
          profile[profileIndex + 1][1] - profile[profileIndex][1],
        ) < 1e-6
      )
    )
      for (let segmentIndex = 0; segmentIndex < radialSegments; segmentIndex++) {
        let baseIndex = profileIndex * (radialSegments + 1) + segmentIndex,
          rowNextIndex = baseIndex + radialSegments + 1,
          diagonalIndex = rowNextIndex + 1,
          columnNextIndex = baseIndex + 1;
        if (profile[profileIndex][0] > 1e-6) {
          indices.push(baseIndex, rowNextIndex, columnNextIndex);
        }
        if (profile[profileIndex + 1][0] > 1e-6) {
          indices.push(rowNextIndex, diagonalIndex, columnNextIndex);
        }
      }
  return bufferGeometryFromArrays(positions, normals, uvs, indices);
}
export function chamferedBoxGeometry(width, height, depth, chamfer = 0.008, anchor = 'center') {
  let halfExtents = [width / 2, height / 2, depth / 2];
  chamfer = Math.min(chamfer, halfExtents[0] * 0.9, halfExtents[1] * 0.9, halfExtents[2] * 0.9);
  let positions = [],
    normals = [],
    uvs = [],
    indices = [];
  for (let cornerIndex = 0; cornerIndex < 8; cornerIndex++)
    for (let axisIndex = 0; axisIndex < 3; axisIndex++) {
      let cornerSigns = [cornerIndex & 1 ? 1 : -1, cornerIndex & 2 ? 1 : -1, cornerIndex & 4 ? 1 : -1],
        cornerPosition = [0, 1, 2].map(
          (extentAxis) =>
            cornerSigns[extentAxis] * (halfExtents[extentAxis] - (extentAxis !== axisIndex ? chamfer : 0)),
        );
      positions.push(cornerPosition[0], cornerPosition[1], cornerPosition[2]);
      normals.push(
        axisIndex === 0 ? cornerSigns[0] : 0,
        axisIndex === 1 ? cornerSigns[1] : 0,
        axisIndex === 2 ? cornerSigns[2] : 0,
      );
      if (axisIndex === 0) {
        uvs.push(cornerPosition[2], cornerPosition[1]);
      } else if (axisIndex === 1) {
        uvs.push(cornerPosition[0], cornerPosition[2]);
      } else {
        uvs.push(cornerPosition[0], cornerPosition[1]);
      }
    }
  let bufferOffset = (cornerIndex, axisIndex) => cornerIndex * 3 + axisIndex,
    pushTriangle = (firstCorner, secondCorner, thirdCorner, normalX, normalY, normalZ) => {
      let edgeOneX = positions[secondCorner * 3] - positions[firstCorner * 3],
        edgeOneY = positions[secondCorner * 3 + 1] - positions[firstCorner * 3 + 1],
        edgeOneZ = positions[secondCorner * 3 + 2] - positions[firstCorner * 3 + 2],
        edgeTwoX = positions[thirdCorner * 3] - positions[firstCorner * 3],
        edgeTwoY = positions[thirdCorner * 3 + 1] - positions[firstCorner * 3 + 1],
        edgeTwoZ = positions[thirdCorner * 3 + 2] - positions[firstCorner * 3 + 2];
      if (
        (edgeOneY * edgeTwoZ - edgeOneZ * edgeTwoY) * normalX +
          (edgeOneZ * edgeTwoX - edgeOneX * edgeTwoZ) * normalY +
          (edgeOneX * edgeTwoY - edgeOneY * edgeTwoX) * normalZ >=
        0
      ) {
        indices.push(firstCorner, secondCorner, thirdCorner);
      } else {
        indices.push(firstCorner, thirdCorner, secondCorner);
      }
    };
  for (let axisIndex = 0; axisIndex < 3; axisIndex++) {
    let nextAxis = (axisIndex + 1) % 3,
      thirdAxis = (axisIndex + 2) % 3;
    for (let faceSide of [0, 1]) {
      let faceCornerIndices = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([cornerBit, edgeBit]) => (faceSide << axisIndex) | (cornerBit << nextAxis) | (edgeBit << thirdAxis)),
        faceNormal = [0, 0, 0];
      faceNormal[axisIndex] = faceSide ? 1 : -1;
      pushTriangle(
        bufferOffset(faceCornerIndices[0], axisIndex),
        bufferOffset(faceCornerIndices[1], axisIndex),
        bufferOffset(faceCornerIndices[2], axisIndex),
        ...faceNormal,
      );
      pushTriangle(
        bufferOffset(faceCornerIndices[0], axisIndex),
        bufferOffset(faceCornerIndices[2], axisIndex),
        bufferOffset(faceCornerIndices[3], axisIndex),
        ...faceNormal,
      );
    }
    for (let faceSide of [0, 1])
      for (let edgeSide of [0, 1]) {
        let faceCorner = (faceSide << nextAxis) | (edgeSide << thirdAxis),
          fullCorner = faceCorner | (1 << axisIndex),
          faceNormal = [0, 0, 0];
        faceNormal[nextAxis] = faceSide ? 1 : -1;
        faceNormal[thirdAxis] = edgeSide ? 1 : -1;
        pushTriangle(
          bufferOffset(faceCorner, nextAxis),
          bufferOffset(fullCorner, nextAxis),
          bufferOffset(fullCorner, thirdAxis),
          ...faceNormal,
        );
        pushTriangle(
          bufferOffset(faceCorner, nextAxis),
          bufferOffset(fullCorner, thirdAxis),
          bufferOffset(faceCorner, thirdAxis),
          ...faceNormal,
        );
      }
  }
  for (let cornerIndex = 0; cornerIndex < 8; cornerIndex++)
    pushTriangle(
      bufferOffset(cornerIndex, 0),
      bufferOffset(cornerIndex, 1),
      bufferOffset(cornerIndex, 2),
      cornerIndex & 1 ? 1 : -1,
      cornerIndex & 2 ? 1 : -1,
      cornerIndex & 4 ? 1 : -1,
    );
  let geometry = bufferGeometryFromArrays(positions, normals, uvs, indices);
  return (anchor === 'bottom' && geometry.translate(0, height / 2, 0), geometry);
}
export function roundedBoxGeometry(
  width,
  height,
  depth,
  cornerRadius = 0.03,
  widthSegments = 3,
  heightSegments = 3,
  depthSegments = 3,
  anchor = 'center',
) {
  let geometry = new THREE.BoxGeometry(width, height, depth, widthSegments, heightSegments, depthSegments),
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal,
    uvs = geometry.attributes.uv,
    halfWidth = width / 2,
    halfHeight = height / 2,
    halfDepth = depth / 2;
  cornerRadius = Math.min(cornerRadius, halfWidth * 0.95, halfHeight * 0.95, halfDepth * 0.95);
  let roundCoordinate = (coordinate, halfExtent, segmentCount) => {
      if (Math.abs(coordinate) > halfExtent - 1e-6 || segmentCount < 3) return coordinate;
      let segmentSpan = (2 * halfExtent) / segmentCount;
      return (coordinate * (halfExtent - cornerRadius)) / (halfExtent - segmentSpan);
    },
    roundingNormal = new THREE.Vector3();
  for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
    let roundedX = roundCoordinate(positions.getX(vertexIndex), halfWidth, widthSegments),
      roundedY = roundCoordinate(positions.getY(vertexIndex), halfHeight, heightSegments),
      roundedZ = roundCoordinate(positions.getZ(vertexIndex), halfDepth, depthSegments),
      clampedX = duplicateClamp(roundedX, -(halfWidth - cornerRadius), halfWidth - cornerRadius),
      clampedY = duplicateClamp(roundedY, -(halfHeight - cornerRadius), halfHeight - cornerRadius),
      clampedZ = duplicateClamp(roundedZ, -(halfDepth - cornerRadius), halfDepth - cornerRadius);
    roundingNormal.set(roundedX - clampedX, roundedY - clampedY, roundedZ - clampedZ);
    if (
      (Math.abs(roundedX) > halfWidth - 1e-5 ? 1 : 0) +
        (Math.abs(roundedY) > halfHeight - 1e-5 ? 1 : 0) +
        (Math.abs(roundedZ) > halfDepth - 1e-5 ? 1 : 0) >=
        2 &&
      roundingNormal.lengthSq() > 1e-12
    ) {
      roundingNormal.normalize();
      roundedX = clampedX + roundingNormal.x * cornerRadius;
      roundedY = clampedY + roundingNormal.y * cornerRadius;
      roundedZ = clampedZ + roundingNormal.z * cornerRadius;
      normals.setXYZ(vertexIndex, roundingNormal.x, roundingNormal.y, roundingNormal.z);
    }
    positions.setXYZ(vertexIndex, roundedX, roundedY, roundedZ);
    let absNormalX = Math.abs(normals.getX(vertexIndex)),
      absNormalY = Math.abs(normals.getY(vertexIndex)),
      absNormalZ = Math.abs(normals.getZ(vertexIndex));
    if (absNormalX >= absNormalY && absNormalX >= absNormalZ) {
      uvs.setXY(vertexIndex, roundedZ, roundedY);
    } else if (absNormalY >= absNormalX && absNormalY >= absNormalZ) {
      uvs.setXY(vertexIndex, roundedX, roundedZ);
    } else {
      uvs.setXY(vertexIndex, roundedX, roundedY);
    }
  }
  return (anchor === 'bottom' && geometry.translate(0, height / 2, 0), geometry);
}
export function transformVertexPositions(geometry, transform) {
  let positions = geometry.attributes.position,
    vertex = new THREE.Vector3();
  for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
    vertex.fromBufferAttribute(positions, vertexIndex);
    transform(vertex, vertexIndex);
    positions.setXYZ(vertexIndex, vertex.x, vertex.y, vertex.z);
  }
  return geometry;
}
export function computeSmoothVertexNormals(geometry) {
  let positions = geometry.attributes.position,
    index = geometry.index,
    vertexCount = positions.count,
    normalMap = new Map(),
    positionKey = (vertexIndex) =>
      Math.round(positions.getX(vertexIndex) * 2e3) +
      ',' +
      Math.round(positions.getY(vertexIndex) * 2e3) +
      ',' +
      Math.round(positions.getZ(vertexIndex) * 2e3),
    positionKeys = new Array(vertexCount);
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++)
    positionKeys[vertexIndex] = positionKey(vertexIndex);
  let vectorA = new THREE.Vector3(),
    vectorB = new THREE.Vector3(),
    vectorC = new THREE.Vector3(),
    indexCount = index ? index.count : vertexCount;
  for (let triangleOffset = 0; triangleOffset < indexCount; triangleOffset += 3) {
    let firstVertex = index ? index.getX(triangleOffset) : triangleOffset,
      secondVertex = index ? index.getX(triangleOffset + 1) : triangleOffset + 1,
      thirdVertex = index ? index.getX(triangleOffset + 2) : triangleOffset + 2;
    vectorA.fromBufferAttribute(positions, firstVertex);
    vectorB.fromBufferAttribute(positions, secondVertex);
    vectorC.fromBufferAttribute(positions, thirdVertex);
    vectorB.sub(vectorA);
    vectorC.sub(vectorA);
    vectorB.cross(vectorC);
    for (let cornerVertex of [firstVertex, secondVertex, thirdVertex]) {
      let normalSum = normalMap.get(positionKeys[cornerVertex]);
      normalSum || ((normalSum = [0, 0, 0]), normalMap.set(positionKeys[cornerVertex], normalSum));
      normalSum[0] += vectorB.x;
      normalSum[1] += vectorB.y;
      normalSum[2] += vectorB.z;
    }
  }
  let normals = new Float32Array(vertexCount * 3);
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
    let normalSum = normalMap.get(positionKeys[vertexIndex]) || [0, 1, 0],
      normalLength = Math.hypot(normalSum[0], normalSum[1], normalSum[2]) || 1;
    normals[vertexIndex * 3] = normalSum[0] / normalLength;
    normals[vertexIndex * 3 + 1] = normalSum[1] / normalLength;
    normals[vertexIndex * 3 + 2] = normalSum[2] / normalLength;
  }
  return (geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3)), geometry);
}
export function invertGeometryWinding(geometry) {
  if (geometry.index) {
    let indices = geometry.index.array;
    for (let triangleOffset = 0; triangleOffset < indices.length; triangleOffset += 3) {
      let swappedVertex = indices[triangleOffset + 1];
      indices[triangleOffset + 1] = indices[triangleOffset + 2];
      indices[triangleOffset + 2] = swappedVertex;
    }
  } else
    for (let attributeName of Object.keys(geometry.attributes)) {
      let attribute = geometry.attributes[attributeName],
        itemSize = attribute.itemSize,
        array = attribute.array;
      for (let triangleOffset = 0; triangleOffset < attribute.count; triangleOffset += 3)
        for (let componentIndex = 0; componentIndex < itemSize; componentIndex++) {
          let swappedValue = array[(triangleOffset + 1) * itemSize + componentIndex];
          array[(triangleOffset + 1) * itemSize + componentIndex] =
            array[(triangleOffset + 2) * itemSize + componentIndex];
          array[(triangleOffset + 2) * itemSize + componentIndex] = swappedValue;
        }
    }
  let normalArray = geometry.attributes.normal.array;
  for (let normalIndex = 0; normalIndex < normalArray.length; normalIndex++)
    normalArray[normalIndex] = -normalArray[normalIndex];
  return geometry;
}
export function removeGeometryGroup(geometry, groupIndex) {
  let group = geometry.groups[groupIndex];
  if (!group) return geometry;
  let indices = Array.from(geometry.index.array);
  indices.splice(group.start, group.count);
  geometry.setIndex(indices);
  for (let otherGroup of geometry.groups) {
    if (otherGroup.start > group.start) {
      otherGroup.start -= group.count;
    }
  }
  return ((group.count = 0), geometry);
}
var cylinderAlignQuaternion = new THREE.Quaternion(),
  cylinderAlignUpAxis = new THREE.Vector3(0, 1, 0),
  cylinderAlignDirection = new THREE.Vector3(),
  cylinderAlignMatrix = new THREE.Matrix4();
export function cylinderBetweenPoints(
  fromPoint,
  toPoint,
  radiusBottom = 0.02,
  radialSegments = 6,
  capped = false,
  radiusTop = radiusBottom,
) {
  cylinderAlignDirection.set(toPoint[0] - fromPoint[0], toPoint[1] - fromPoint[1], toPoint[2] - fromPoint[2]);
  let length = cylinderAlignDirection.length();
  cylinderAlignDirection.normalize();
  let cylinderShape = cylinderGeometry(radiusTop, radiusBottom, length, radialSegments, !capped);
  return (
    cylinderAlignQuaternion.setFromUnitVectors(cylinderAlignUpAxis, cylinderAlignDirection),
    cylinderAlignMatrix.compose(
      new THREE.Vector3(
        (fromPoint[0] + toPoint[0]) / 2,
        (fromPoint[1] + toPoint[1]) / 2,
        (fromPoint[2] + toPoint[2]) / 2,
      ),
      cylinderAlignQuaternion,
      new THREE.Vector3(1, 1, 1),
    ),
    cylinderShape.applyMatrix4(cylinderAlignMatrix),
    cylinderShape
  );
}
export function extrudePolygonGeometry(points, depth, { soft: softness = 0.6, caps: withCaps = true } = {}) {
  let pointCount = points.length,
    positions = [],
    normals = [],
    uvs = [],
    indices = [],
    halfDepth = depth / 2,
    edgeNormals = [],
    perimeter = 0,
    arcLengths = [0];
  for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
    let point = points[pointIndex],
      nextPoint = points[(pointIndex + 1) % pointCount],
      deltaX = nextPoint[0] - point[0],
      deltaY = nextPoint[1] - point[1],
      deltaLength = Math.hypot(deltaX, deltaY) || 1;
    edgeNormals.push([deltaY / deltaLength, -deltaX / deltaLength]);
    perimeter += deltaLength;
    arcLengths.push(perimeter);
  }
  let smoothNormal = (pointIndex, neighborIndex) => {
    let firstNormal = edgeNormals[pointIndex],
      secondNormal = edgeNormals[(neighborIndex + pointCount) % pointCount];
    if (firstNormal[0] * secondNormal[0] + firstNormal[1] * secondNormal[1] > Math.cos(softness)) {
      let sumX = firstNormal[0] + secondNormal[0],
        sumY = firstNormal[1] + secondNormal[1],
        sumLength = Math.hypot(sumX, sumY) || 1;
      return [sumX / sumLength, sumY / sumLength];
    }
    return firstNormal;
  };
  for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
    let point = points[pointIndex],
      nextPoint = points[(pointIndex + 1) % pointCount],
      previousNormal = smoothNormal(pointIndex, pointIndex - 1),
      nextNormal = smoothNormal(pointIndex, pointIndex + 1),
      baseVertexIndex = positions.length / 3;
    positions.push(
      point[0],
      point[1],
      halfDepth,
      point[0],
      point[1],
      -halfDepth,
      nextPoint[0],
      nextPoint[1],
      -halfDepth,
      nextPoint[0],
      nextPoint[1],
      halfDepth,
    );
    normals.push(
      previousNormal[0],
      previousNormal[1],
      0,
      previousNormal[0],
      previousNormal[1],
      0,
      nextNormal[0],
      nextNormal[1],
      0,
      nextNormal[0],
      nextNormal[1],
      0,
    );
    uvs.push(
      arcLengths[pointIndex],
      halfDepth,
      arcLengths[pointIndex],
      -halfDepth,
      arcLengths[pointIndex + 1],
      -halfDepth,
      arcLengths[pointIndex + 1],
      halfDepth,
    );
    indices.push(
      baseVertexIndex,
      baseVertexIndex + 1,
      baseVertexIndex + 2,
      baseVertexIndex,
      baseVertexIndex + 2,
      baseVertexIndex + 3,
    );
  }
  if (withCaps) {
    let capTriangulation = THREE.ShapeUtils.triangulateShape(
      points.map((vertex) => new THREE.Vector2(vertex[0], vertex[1])),
      [],
    );
    for (let capSide of [1, -1]) {
      let capBaseIndex = positions.length / 3;
      for (let vertex of points) {
        positions.push(vertex[0], vertex[1], capSide * halfDepth);
        normals.push(0, 0, capSide);
        uvs.push(vertex[0], vertex[1]);
      }
      for (let capTriangle of capTriangulation) {
        if (capSide > 0) {
          indices.push(capBaseIndex + capTriangle[0], capBaseIndex + capTriangle[1], capBaseIndex + capTriangle[2]);
        } else {
          indices.push(capBaseIndex + capTriangle[0], capBaseIndex + capTriangle[2], capBaseIndex + capTriangle[1]);
        }
      }
    }
  }
  return bufferGeometryFromArrays(positions, normals, uvs, indices);
}
export function doubleSidedRibbonGeometry(spinePoints, offsetVector, doubleSided = true) {
  let pointCount = spinePoints.length,
    positions = [],
    uvs = [],
    indices = [],
    arcLength = 0,
    fullWidth = Math.hypot(offsetVector[0], offsetVector[1], offsetVector[2]) * 2;
  for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
    if (pointIndex) {
      arcLength += Math.hypot(
        spinePoints[pointIndex][0] - spinePoints[pointIndex - 1][0],
        spinePoints[pointIndex][1] - spinePoints[pointIndex - 1][1],
        spinePoints[pointIndex][2] - spinePoints[pointIndex - 1][2],
      );
    }
    positions.push(
      spinePoints[pointIndex][0] - offsetVector[0],
      spinePoints[pointIndex][1] - offsetVector[1],
      spinePoints[pointIndex][2] - offsetVector[2],
      spinePoints[pointIndex][0] + offsetVector[0],
      spinePoints[pointIndex][1] + offsetVector[1],
      spinePoints[pointIndex][2] + offsetVector[2],
    );
    uvs.push(arcLength, 0, arcLength, fullWidth);
  }
  for (let segmentIndex = 0; segmentIndex < pointCount - 1; segmentIndex++) {
    let baseVertexIndex = segmentIndex * 2;
    indices.push(
      baseVertexIndex,
      baseVertexIndex + 1,
      baseVertexIndex + 3,
      baseVertexIndex,
      baseVertexIndex + 3,
      baseVertexIndex + 2,
    );
  }
  let geometry = bufferGeometryFromArrays(positions, null, uvs, indices);
  if (!doubleSided) return geometry;
  let backGeometry = geometry.clone(),
    backIndices = backGeometry.index.array;
  for (let triangleOffset = 0; triangleOffset < backIndices.length; triangleOffset += 3) {
    let swappedVertex = backIndices[triangleOffset + 1];
    backIndices[triangleOffset + 1] = backIndices[triangleOffset + 2];
    backIndices[triangleOffset + 2] = swappedVertex;
  }
  let backNormals = backGeometry.attributes.normal.array;
  for (let normalIndex = 0; normalIndex < backNormals.length; normalIndex++)
    backNormals[normalIndex] = -backNormals[normalIndex];
  return mergeGeometriesList([geometry, backGeometry]);
}
export function planeGeometry(width, height) {
  return new THREE.PlaneGeometry(width, height);
}
function curvedPanelGeometry(radius, arcLength, height, segmentCount = 4) {
  let positions = [],
    normals = [],
    uvs = [],
    indices = [];
  for (let segmentIndex = 0; segmentIndex <= segmentCount; segmentIndex++) {
    let angle = ((segmentIndex / segmentCount - 0.5) * arcLength) / radius,
      sinAngle = Math.sin(angle),
      cosAngle = Math.cos(angle);
    positions.push(radius * sinAngle, -height / 2, radius * cosAngle, radius * sinAngle, height / 2, radius * cosAngle);
    normals.push(sinAngle, 0, cosAngle, sinAngle, 0, cosAngle);
    uvs.push(segmentIndex / segmentCount, 0, segmentIndex / segmentCount, 1);
  }
  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex++) {
    let baseVertexIndex = segmentIndex * 2;
    indices.push(
      baseVertexIndex,
      baseVertexIndex + 2,
      baseVertexIndex + 3,
      baseVertexIndex,
      baseVertexIndex + 3,
      baseVertexIndex + 1,
    );
  }
  return bufferGeometryFromArrays(positions, normals, uvs, indices);
}
export function worldUvTorusGeometry(
  radius,
  tubeRadius,
  radialSegments = 6,
  tubularSegments = 12,
  arcLength = piRadians * 2,
) {
  let geometry = new THREE.TorusGeometry(radius, tubeRadius, radialSegments, tubularSegments, arcLength),
    uvAttr = geometry.attributes.uv;
  for (let uvIndex = 0; uvIndex < uvAttr.count; uvIndex++)
    uvAttr.setXY(uvIndex, uvAttr.getX(uvIndex) * arcLength * radius, uvAttr.getY(uvIndex) * 2 * piRadians * tubeRadius);
  return geometry;
}
export function worldUvSphereGeometry(radius, widthSegments = 8, heightSegments = 6) {
  let geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments),
    uvAttr = geometry.attributes.uv;
  for (let uvIndex = 0; uvIndex < uvAttr.count; uvIndex++)
    uvAttr.setXY(uvIndex, uvAttr.getX(uvIndex) * 2 * piRadians * radius, uvAttr.getY(uvIndex) * piRadians * radius);
  return geometry;
}
function tintVertexColors(geometry, tint) {
  let vertexCount = geometry.attributes.position.count,
    colorAttr = geometry.attributes.color;
  if (
    (colorAttr ||
      ((colorAttr = new THREE.BufferAttribute(new Float32Array(vertexCount * 3).fill(1), 3)),
      geometry.setAttribute('color', colorAttr)),
    tint === 1 || tint == null)
  )
    return geometry;
  let colorArray = colorAttr.array;
  if (typeof tint == 'function') {
    let positions = geometry.attributes.position;
    for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
      let tintValue = tint(positions.getX(vertexIndex), positions.getY(vertexIndex), positions.getZ(vertexIndex));
      if (typeof tintValue == 'number') {
        colorArray[vertexIndex * 3] *= tintValue;
        colorArray[vertexIndex * 3 + 1] *= tintValue;
        colorArray[vertexIndex * 3 + 2] *= tintValue;
      } else {
        colorArray[vertexIndex * 3] *= tintValue[0];
        colorArray[vertexIndex * 3 + 1] *= tintValue[1];
        colorArray[vertexIndex * 3 + 2] *= tintValue[2];
      }
    }
    return geometry;
  }
  let tintX = typeof tint == 'number' ? tint : tint[0],
    tintY = typeof tint == 'number' ? tint : tint[1],
    tintZ = typeof tint == 'number' ? tint : tint[2];
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
    colorArray[vertexIndex * 3] *= tintX;
    colorArray[vertexIndex * 3 + 1] *= tintY;
    colorArray[vertexIndex * 3 + 2] *= tintZ;
  }
  return geometry;
}
var paintPalette = {
  red: ['paint_red', 1],
  blue: ['paint_blue', 1],
  green: ['paint_green', 1],
  yellow: ['paint_yellow', 1],
  orange: ['paint_orange', 1],
  white: ['paint_white', 1],
  grey: ['paint_grey', 1],
  teal: ['paint_teal', 1],
  rust: ['steel_rust', 1],
  black: ['paint_grey', [0.2, 0.2, 0.22]],
  olive: ['paint_green', [0.75, 0.8, 0.45]],
};
export function resolvePaintMaterial(paintName, fallbackPaint = 'blue') {
  return paintPalette[paintName] || paintPalette[fallbackPaint];
}
// No effect today: a matrix scratch allocated beside the pose scratches but never read, because
// createTransformMatrix composes its own matrix (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a
// later decision).
var poseMatrixScratch = new THREE.Matrix4(),
  poseQuaternion = new THREE.Quaternion(),
  poseEuler = new THREE.Euler(),
  posePosition = new THREE.Vector3(),
  poseScale = new THREE.Vector3();
function createTransformMatrix({ p: position = [0, 0, 0], r: rotation = [0, 0, 0], s: scale = 1 } = {}) {
  return (
    poseEuler.set(rotation[0], rotation[1], rotation[2]),
    poseQuaternion.setFromEuler(poseEuler),
    posePosition.set(position[0], position[1], position[2]),
    typeof scale == 'number' ? poseScale.set(scale, scale, scale) : poseScale.set(scale[0], scale[1], scale[2]),
    new THREE.Matrix4().compose(posePosition, poseQuaternion, poseScale)
  );
}
export var ClutterPropBuilder = class {
    constructor(game, propId, seed = 1) {
      this.G = game;
      this.name = propId;
      this.seed = Math.abs(seed | 0);
      this.rng = createSeededRandom((this.seed + 1) * 7919 + propId.length * 131);
      this.b = new Map();
      this.stack = [new THREE.Matrix4()];
    }
    push(transform) {
      return (
        this.stack.push(this.stack[this.stack.length - 1].clone().multiply(createTransformMatrix(transform))), this
      );
    }
    pop() {
      return (this.stack.pop(), this);
    }
    mat(materialKey, options) {
      return this.G.mats.get(materialKey, { vertexColors: true, ...(options || {}) });
    }
    add(material, geometry, transform, tint = 1, { raw: raw = false, cast: castShadow = true } = {}) {
      let resolvedMaterial = typeof material == 'string' ? this.mat(material) : material;
      if (transform) {
        transformGeometry(geometry, transform);
      }
      geometry.applyMatrix4(this.stack[this.stack.length - 1]);
      raw || tintVertexColors(geometry, tint);
      let bucketKey = resolvedMaterial.uuid + (castShadow ? 'c' : 'n'),
        bucket = this.b.get(bucketKey);
      return (
        bucket ||
          ((bucket = { mat: resolvedMaterial, geos: [], raw: raw, cast: castShadow }), this.b.set(bucketKey, bucket)),
        bucket.geos.push(geometry),
        this
      );
    }
    decal(decal, decalWidth, transform, decalHeight) {
      return this.add(
        decal.material,
        planeGeometry(decalWidth, decalHeight || decalWidth / (decal.aspect || 1)),
        transform,
        1,
        { raw: true, cast: false },
      );
    }
    label(text, options, width, height, transform) {
      let labelInfo = this.G.mats.label(text, options),
        planeWidth = Math.min(width, height * (labelInfo.aspect || 1));
      return this.add(
        labelInfo.material,
        planeGeometry(planeWidth, planeWidth / (labelInfo.aspect || 1)),
        transform,
        1,
        { raw: true, cast: false },
      );
    }
    cdecal(decal, radius, arcLength, transform, heightOverride) {
      return this.add(
        decal.material,
        curvedPanelGeometry(radius, arcLength, heightOverride || arcLength / (decal.aspect || 1)),
        transform,
        1,
        {
          raw: true,
          cast: false,
        },
      );
    }
    finish({ size: size, colliders: colliders, grime: grime = 1, surface: surface } = {}) {
      let group = new THREE.Group(),
        noiseSeed = this.seed * 3.71;
      for (let bucket of this.b.values()) {
        let mergedGeometry = mergeGeometriesList(bucket.geos);
        if (!bucket.raw && grime > 0 && mergedGeometry.attributes.color) {
          let positions = mergedGeometry.attributes.position,
            normals = mergedGeometry.attributes.normal,
            colorArray = mergedGeometry.attributes.color.array;
          for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
            let posX = positions.getX(vertexIndex),
              posY = positions.getY(vertexIndex),
              posZ = positions.getZ(vertexIndex),
              normalY = normals.getY(vertexIndex),
              grimeNoise = valueNoise3D(posX * 1.9 + noiseSeed, posY * 1.9, posZ * 1.9 + 5.3),
              streakNoise = valueNoise3D(posX * 9 + 2.1, posY * 9 + noiseSeed, posZ * 9),
              shade =
                (0.82 + 0.18 * grimeNoise) *
                (0.92 + 0.08 * streakNoise) *
                (0.76 + 0.24 * duplicateClamp(normalY * 0.6 + 0.62, 0, 1)),
              dirtMask = duplicateClamp(1 - posY / 0.2, 0, 1);
            shade *= 1 - 0.42 * dirtMask * dirtMask * (0.55 + 0.45 * streakNoise);
            shade = 1 + (shade - 1) * grime;
            colorArray[vertexIndex * 3] *= shade;
            colorArray[vertexIndex * 3 + 1] *= shade * (1 - 0.05 * dirtMask * grime);
            colorArray[vertexIndex * 3 + 2] *= shade * (1 - 0.12 * dirtMask * grime);
          }
        }
        let mesh = new THREE.Mesh(mergedGeometry, bucket.mat);
        mesh.castShadow = bucket.cast;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      let sizeFallback = propSizes[this.name] || [1, 1, 1, '', 'metal'],
        resolvedSize = size || [sizeFallback[0], sizeFallback[1], sizeFallback[2]];
      return (
        (group.userData.size = resolvedSize),
        (group.userData.colliders = colliders || [
          {
            min: [-resolvedSize[0] / 2, 0, -resolvedSize[2] / 2],
            max: [resolvedSize[0] / 2, resolvedSize[1], resolvedSize[2] / 2],
            surface: surface || sizeFallback[4],
          },
        ]),
        group
      );
    }
  },
  builtPropGeometryCache = new Map();
export function cachedGeometryClone(cacheKey, factory) {
  let cached = builtPropGeometryCache.get(cacheKey);
  return (cached || ((cached = factory()), builtPropGeometryCache.set(cacheKey, cached)), cached.clone(true));
}
export var smoothstepBetween = (edgeStart, edgeEnd, value) => {
  let fraction = duplicateClamp((value - edgeStart) / (edgeEnd - edgeStart), 0, 1);
  return fraction * fraction * (3 - 2 * fraction);
};
export function uvOffsetPlaneGeometry(width, height, offsetX = 0, offsetY = 0) {
  let geometry = new THREE.PlaneGeometry(width, height),
    uvAttr = geometry.attributes.uv,
    positions = geometry.attributes.position;
  for (let uvIndex = 0; uvIndex < uvAttr.count; uvIndex++)
    uvAttr.setXY(uvIndex, positions.getX(uvIndex) + offsetX, positions.getY(uvIndex) + offsetY);
  return geometry;
}
export var facingYawRotations = {
  pz: [0, 0, 0],
  nz: [0, piRadians, 0],
  px: [0, halfPiRadians, 0],
  nx: [0, -halfPiRadians, 0],
};
