// esbuild namespace helpers used by every subsystem
var defineProperty = Object.defineProperty;
export var defineExportGetters = (target, getters) => {
  for (var getterName in getters) defineProperty(target, getterName, { get: getters[getterName], enumerable: true });
};
