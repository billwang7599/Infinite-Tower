import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Scene } from "@babylonjs/core";
import type { TreeName } from "../../src/visuals/trees/treeCatalog.js";
import { treeFrom, type TreeModel } from "../../src/visuals/trees/treeModels.js";

export const TREE_FILES = fileURLToPath(new URL("../../public/trees/", import.meta.url));

export const treeOf = (scene: Scene, name: TreeName): Promise<TreeModel> => treeFrom(scene, new Uint8Array(readFileSync(`${TREE_FILES}${name}.glb`)));
