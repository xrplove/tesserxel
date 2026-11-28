import * as tesserxel from "../../build/esm/tesserxel.js";
import { demicubeEdges, demicubeVertices, fiveOrthoplexEdges, fiveOrthoplexVertices, decagonDuocone5, fiveSimplexEdges, fiveSimplexVertices, normalize5, octagonDodecahedronProduct5, octagonalDodecahedralTegum5, pentaractEdges, pentaractVertices, projectStereographic, Rotation5, truncatedDemicube5, truncatedRegularPolytope5 } from "./5d-math.js";
const MAX_STEREOGRAPHIC_SCALE = 1 / (1 - Math.cos(Math.PI / 4));
const POLE_SEGMENT_CUTOFF_COS = Math.cos(Math.PI / 18);
function toVec4(v) {
    return new tesserxel.math.Vec4(v[0], v[1], v[2], v[3]);
}
function interpolateOnS4(a, b, t) {
    const dot = Math.max(-1, Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0)));
    const distance = Math.acos(dot);
    if (distance < 1e-8)
        return [...a];
    const denominator = Math.sin(distance);
    const fromScale = Math.sin((1 - t) * distance) / denominator;
    const toScale = Math.sin(t * distance) / denominator;
    return normalize5(a.map((value, i) => fromScale * value + toScale * b[i]));
}
function stereographicScale(v) {
    return Math.min(MAX_STEREOGRAPHIC_SCALE, 1 / (1 - v[4]));
}
function edgeApproachesProjectionPole(a, b) {
    const dot = Math.max(-1, Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0)));
    const arcAngle = Math.acos(dot);
    if (arcAngle < 1e-8)
        return Math.max(a[4], b[4]) > POLE_SEGMENT_CUTOFF_COS;
    const sineCoefficient = (b[4] - a[4] * dot) / Math.sin(arcAngle);
    let maxPoleComponent = Math.max(a[4], b[4]);
    const stationaryAngle = Math.atan2(sineCoefficient, a[4]);
    for (let turn = -2; turn <= 2; turn++) {
        const angle = stationaryAngle + turn * Math.PI;
        if (angle > 0 && angle < arcAngle) {
            maxPoleComponent = Math.max(maxPoleComponent, a[4] * Math.cos(angle) + sineCoefficient * Math.sin(angle));
        }
    }
    return maxPoleComponent > POLE_SEGMENT_CUTOFF_COS;
}
async function load5DPolytope(vertices, edges, lang = "en") {
    const FOUR = tesserxel.four;
    const canvas = document.getElementById("gpu-canvas");
    const rotation = new Rotation5();
    const app = await FOUR.App.create({
        canvas,
        controllerConfig: { preventDefault: true }
    });
    const camera = app.camera;
    camera.position.set(0, 0, 0, 2.4);
    camera.fov = 70;
    camera.lookAt(tesserxel.math.Vec4.wNeg, new tesserxel.math.Vec4());
    const trackball = new tesserxel.ui.ctrl.TrackBallController(camera, true);
    const retinaController = app.retinaController;
    if (!retinaController)
        throw new Error("The default RetinaController was not created.");
    const strutGeometry = new FOUR.Geometry(tesserxel.mesh.tetra.spherinderSide(0.06, 0.06, 3, 3, 1, 1));
    const vertexGeometry = new FOUR.Geometry(tesserxel.mesh.tetra.glome(0.12, 12, 12, 8));
    const strutMaterial = new FOUR.BasicMaterial({ r: 0.25, g: 0.8, b: 1, a: 1 });
    const vertexMaterial = new FOUR.BasicMaterial({ r: 1, g: 0.72, b: 0.16, a: 1 });
    const struts = [];
    for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex++) {
        const [from, to] = edges[edgeIndex];
        const dot = Math.max(-1, Math.min(1, vertices[from].reduce((sum, component, i) => sum + component * vertices[to][i], 0)));
        const arcDistance = Math.acos(dot);
        const steps = Math.max(1, Math.ceil(arcDistance / (Math.PI / 18)));
        for (let step = 0; step < steps; step++) {
            const mesh = new FOUR.Mesh(strutGeometry, strutMaterial);
            mesh.scale = new tesserxel.math.Vec4(1, 1, 1, 1);
            app.scene.add(mesh);
            struts.push({ mesh, from, to, edgeIndex, step, steps });
        }
    }
    const vertexMeshes = vertices.map(() => {
        const mesh = new FOUR.Mesh(vertexGeometry, vertexMaterial);
        mesh.scale = new tesserxel.math.Vec4(1, 1, 1, 1);
        app.scene.add(mesh);
        return mesh;
    });
    const updatePolytopeTransforms = () => {
        const edgesNearPole = edges.map(([from, to]) => edgeApproachesProjectionPole(rotation.transform(vertices[from]), rotation.transform(vertices[to])));
        for (const { mesh, from, to, edgeIndex, step, steps } of struts) {
            const rotatedMidpoint = rotation.transform(interpolateOnS4(vertices[from], vertices[to], (step + 0.5) / steps));
            if (edgesNearPole[edgeIndex] && rotatedMidpoint[4] > POLE_SEGMENT_CUTOFF_COS) {
                mesh.scale.set(0, 0, 0, 0);
                mesh.needsUpdateCoord = true;
                continue;
            }
            const a = toVec4(projectStereographic(rotation.transform(interpolateOnS4(vertices[from], vertices[to], step / steps))));
            const b = toVec4(projectStereographic(rotation.transform(interpolateOnS4(vertices[from], vertices[to], (step + 1) / steps))));
            const delta = b.clone().subs(a);
            const length = delta.norm();
            const direction = length > 1e-5 ? delta.norms() : tesserxel.math.Vec4.w.clone();
            mesh.position.copy(a.adds(b).mulfs(0.5));
            mesh.rotation.copy(tesserxel.math.Rotor.lookAt(tesserxel.math.Vec4.w, direction));
            const projectionScale = stereographicScale(rotatedMidpoint);
            mesh.scale.set(projectionScale, projectionScale, projectionScale, Math.max(length, 0.001));
            mesh.needsUpdateCoord = true;
        }
        for (let i = 0; i < vertices.length; i++) {
            const rotatedVertex = rotation.transform(vertices[i]);
            const mesh = vertexMeshes[i];
            mesh.position.copy(toVec4(projectStereographic(rotatedVertex)));
            const projectionScale = stereographicScale(rotatedVertex);
            mesh.scale.set(projectionScale, projectionScale, projectionScale, projectionScale);
            mesh.needsUpdateCoord = true;
        }
    };
    updatePolytopeTransforms();
    const fiveDController = {
        enabled: true,
        keyRotateSpeed: 0.001,
        registGui(gui) {
            gui.keybindingMgr.addGroup("fiveD", {
                title: { zh: "五维投影点控制", en: "5D Projection Pole Control" },
                actions: {
                    left: { title: { zh: "投影点向左", en: "Move Projection Pole Left" }, key: "KeyA" },
                    right: { title: { zh: "投影点向右", en: "Move Projection Pole Right" }, key: "KeyD" },
                    up: { title: { zh: "投影点向上", en: "Move Projection Pole Up" }, key: "KeyW" },
                    down: { title: { zh: "投影点向下", en: "Move Projection Pole Down" }, key: "KeyS" },
                    ana: { title: { zh: "投影点侧前移", en: "Move Projection Pole Ana" }, key: "KeyQ" },
                    kata: { title: { zh: "投影点侧后移", en: "Move Projection Pole Kata" }, key: "KeyE" },
                    front: { title: { zh: "投影点前移", en: "Move Projection Pole Forward" }, key: "Space" },
                    back: { title: { zh: "投影点后移", en: "Move Projection Pole Backward" }, key: "ShiftLeft" }
                }
            });
        },
        update(state) {
            const retinaActive = state.enabledCtrlPath.includes("retina");
            if (retinaActive)
                return;
            const active = (action) => state.isActionActive(action, "fiveD");
            const delta = (positive, negative) => (active(positive) ? 1 : 0) - (active(negative) ? 1 : 0);
            const angle = this.keyRotateSpeed * state.mspf;
            const right = tesserxel.math.Vec4.x.clone().rotates(camera.rotation);
            const up = tesserxel.math.Vec4.y.clone().rotates(camera.rotation);
            const ana = tesserxel.math.Vec4.z.clone().rotates(camera.rotation);
            const back = tesserxel.math.Vec4.wNeg.clone().rotates(camera.rotation);
            const rightTurn = delta("right", "left") * angle;
            const upTurn = delta("up", "down") * angle;
            const anaTurn = delta("kata", "ana") * angle;
            const backTurn = delta("back", "front") * angle;
            let changed = false;
            if (rightTurn) {
                rotation.rotateVectorPlane([right.x, right.y, right.z, right.w], rightTurn);
                changed = true;
            }
            if (upTurn) {
                rotation.rotateVectorPlane([up.x, up.y, up.z, up.w], upTurn);
                changed = true;
            }
            if (anaTurn) {
                rotation.rotateVectorPlane([ana.x, ana.y, ana.z, ana.w], anaTurn);
                changed = true;
            }
            if (backTurn) {
                rotation.rotateVectorPlane([back.x, back.y, back.z, back.w], backTurn);
                changed = true;
            }
            if (changed) {
                updatePolytopeTransforms();
            }
        }
    };
    app.controllerRegistry.remove(retinaController);
    app.controllerRegistry.add(fiveDController);
    app.controllerRegistry.add(trackball);
    app.controllerRegistry.add(retinaController);
    app.renderer.core.setDisplayConfig({ opacity: 20 });
    app.scene.setBackgroundColor({ r: 0.025, g: 0.03, b: 0.05, a: 0.01 });
    app.run();
}
export var pentaract;
(function (pentaract) {
    function load(lang = "en") {
        return load5DPolytope(pentaractVertices(), pentaractEdges(), lang);
    }
    pentaract.load = load;
})(pentaract || (pentaract = {}));
export var demicube;
(function (demicube) {
    function load(lang = "en") {
        return load5DPolytope(demicubeVertices(), demicubeEdges(), lang);
    }
    demicube.load = load;
})(demicube || (demicube = {}));
export var five_simplex;
(function (five_simplex) {
    function load(lang = "en") {
        return load5DPolytope(fiveSimplexVertices(), fiveSimplexEdges(), lang);
    }
    five_simplex.load = load;
})(five_simplex || (five_simplex = {}));
export var five_orthoplex;
(function (five_orthoplex) {
    function load(lang = "en") {
        return load5DPolytope(fiveOrthoplexVertices(), fiveOrthoplexEdges(), lang);
    }
    five_orthoplex.load = load;
})(five_orthoplex || (five_orthoplex = {}));
export var octagon_dodecahedron_product;
(function (octagon_dodecahedron_product) {
    function load(lang = "en") {
        const polytope = octagonDodecahedronProduct5();
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    octagon_dodecahedron_product.load = load;
})(octagon_dodecahedron_product || (octagon_dodecahedron_product = {}));
export var octagonal_dodecahedral_tegum;
(function (octagonal_dodecahedral_tegum) {
    function load(lang = "en") {
        const polytope = octagonalDodecahedralTegum5();
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    octagonal_dodecahedral_tegum.load = load;
})(octagonal_dodecahedral_tegum || (octagonal_dodecahedral_tegum = {}));
export var decagon_duocone;
(function (decagon_duocone) {
    function load(lang = "en") {
        const polytope = decagonDuocone5();
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    decagon_duocone.load = load;
})(decagon_duocone || (decagon_duocone = {}));
export var truncated_pentaract;
(function (truncated_pentaract) {
    function load(lang = "en") {
        const polytope = truncatedRegularPolytope5([4, 3, 3, 3], 0.25);
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    truncated_pentaract.load = load;
})(truncated_pentaract || (truncated_pentaract = {}));
export var truncated_demicube;
(function (truncated_demicube) {
    function load(lang = "en") {
        const polytope = truncatedDemicube5(0.25);
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    truncated_demicube.load = load;
})(truncated_demicube || (truncated_demicube = {}));
export var truncated_five_simplex;
(function (truncated_five_simplex) {
    function load(lang = "en") {
        const polytope = truncatedRegularPolytope5([3, 3, 3, 3], 0.25);
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    truncated_five_simplex.load = load;
})(truncated_five_simplex || (truncated_five_simplex = {}));
export var truncated_five_orthoplex;
(function (truncated_five_orthoplex) {
    function load(lang = "en") {
        const polytope = truncatedRegularPolytope5([3, 3, 3, 4], 0.25);
        return load5DPolytope(polytope.vertices, polytope.edges, lang);
    }
    truncated_five_orthoplex.load = load;
})(truncated_five_orthoplex || (truncated_five_orthoplex = {}));
//# sourceMappingURL=5d.js.map