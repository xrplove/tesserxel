import * as tesserxel from "../../build/esm/tesserxel.js";

export type Vec5 = [number, number, number, number, number];
export type Vec4Tuple = [number, number, number, number];

export class Rotation5 {
    private matrix = [
        1, 0, 0, 0, 0,
        0, 1, 0, 0, 0,
        0, 0, 1, 0, 0,
        0, 0, 0, 1, 0,
        0, 0, 0, 0, 1
    ];

    rotatePlane(i: number, j: number, angle: number) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        for (let col = 0; col < 5; col++) {
            const a = i * 5 + col;
            const b = j * 5 + col;
            const x = this.matrix[a];
            const y = this.matrix[b];
            this.matrix[a] = c * x - s * y;
            this.matrix[b] = s * x + c * y;
        }
    }

    rotateVectorPlane(axis: [number, number, number, number], angle: number) {
        const length = Math.hypot(...axis);
        const u = axis.map(component => component / length);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const axisRow = new Array<number>(5).fill(0);
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 5; col++) {
                axisRow[col] += u[row] * this.matrix[row * 5 + col];
            }
        }
        const poleRow = this.matrix.slice(20, 25);
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 5; col++) {
                const index = row * 5 + col;
                this.matrix[index] += (c - 1) * u[row] * axisRow[col] - s * u[row] * poleRow[col];
            }
        }
        for (let col = 0; col < 5; col++) {
            this.matrix[20 + col] = s * axisRow[col] + c * poleRow[col];
        }
    }

    transform(v: Vec5): Vec5 {
        const out: Vec5 = [0, 0, 0, 0, 0];
        for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 5; col++) {
                out[row] += this.matrix[row * 5 + col] * v[col];
            }
        }
        return out;
    }
}

export function pentaractVertices(): Vec5[] {
    const vertices: Vec5[] = [];
    for (let bits = 0; bits < 32; bits++) {
        const v: Vec5 = [
            bits & 1 ? 1 : -1,
            bits & 2 ? 1 : -1,
            bits & 4 ? 1 : -1,
            bits & 8 ? 1 : -1,
            bits & 16 ? 1 : -1
        ];
        vertices.push(normalize5(v));
    }
    return vertices;
}

export function pentaractEdges(): Array<[number, number]> {
    const edges: Array<[number, number]> = [];
    for (let vertex = 0; vertex < 32; vertex++) {
        for (let axis = 0; axis < 5; axis++) {
            const neighbor = vertex ^ (1 << axis);
            if (vertex < neighbor) edges.push([vertex, neighbor]);
        }
    }
    return edges;
}

export function demicubeVertices(): Vec5[] {
    const vertices: Vec5[] = [];
    for (let bits = 0; bits < 32; bits++) {
        let parity = 0;
        for (let value = bits; value; value >>>= 1) parity ^= value & 1;
        if (parity !== 0) continue;
        vertices.push(normalize5([
            bits & 1 ? 1 : -1,
            bits & 2 ? 1 : -1,
            bits & 4 ? 1 : -1,
            bits & 8 ? 1 : -1,
            bits & 16 ? 1 : -1
        ]));
    }
    return vertices;
}

export function demicubeEdges(): Array<[number, number]> {
    const vertexIndex = new Map<number, number>();
    let index = 0;
    for (let bits = 0; bits < 32; bits++) {
        let parity = 0;
        for (let value = bits; value; value >>>= 1) parity ^= value & 1;
        if (parity === 0) vertexIndex.set(bits, index++);
    }

    const edges: Array<[number, number]> = [];
    for (const [bits, from] of vertexIndex) {
        for (let firstAxis = 0; firstAxis < 5; firstAxis++) {
            for (let secondAxis = firstAxis + 1; secondAxis < 5; secondAxis++) {
                const neighbor = bits ^ (1 << firstAxis) ^ (1 << secondAxis);
                if (bits < neighbor) edges.push([from, vertexIndex.get(neighbor)!]);
            }
        }
    }
    return edges;
}

export function fiveSimplexVertices(): Vec5[] {
    const vertices: Vec5[] = [];
    for (let row = 0; row < 6; row++) {
        const vertex: Vec5 = [0, 0, 0, 0, 0];
        for (let col = 0; col < 5; col++) {
            const denominator = Math.sqrt((col + 1) * (col + 2));
            if (row <= col) vertex[col] = 1 / denominator;
            else if (row === col + 1) vertex[col] = -(col + 1) / denominator;
        }
        vertices.push(normalize5(vertex));
    }
    return vertices;
}

export function fiveSimplexEdges(): Array<[number, number]> {
    const edges: Array<[number, number]> = [];
    for (let from = 0; from < 6; from++) {
        for (let to = from + 1; to < 6; to++) edges.push([from, to]);
    }
    return edges;
}

export function fiveOrthoplexVertices(): Vec5[] {
    const vertices: Vec5[] = [];
    for (let axis = 0; axis < 5; axis++) {
        const positive: Vec5 = [0, 0, 0, 0, 0];
        positive[axis] = 1;
        vertices.push(positive);
        const negative: Vec5 = [0, 0, 0, 0, 0];
        negative[axis] = -1;
        vertices.push(negative);
    }
    return vertices;
}

export function fiveOrthoplexEdges(): Array<[number, number]> {
    const edges: Array<[number, number]> = [];
    for (let from = 0; from < 10; from++) {
        for (let to = from + 1; to < 10; to++) {
            if (Math.floor(from / 2) !== Math.floor(to / 2)) edges.push([from, to]);
        }
    }
    return edges;
}

export function octagonDodecahedronProduct5(): {
    vertices: Vec5[];
    edges: Array<[number, number]>;
} {
    const dodecahedron = new tesserxel.math.Polytope([5, 3]).getRegularPolytope();
    const dodecahedronVertices = dodecahedron[0] as unknown as tesserxel.math.Vec4[];
    const dodecahedronEdges = dodecahedron[1] as unknown as Array<[number, number]>;
    const factorScale = 1 / Math.sqrt(2);
    const vertices: Vec5[] = [];

    for (let polygonVertex = 0; polygonVertex < 8; polygonVertex++) {
        const angle = 2 * Math.PI * polygonVertex / 8;
        for (const vertex of dodecahedronVertices) {
            vertices.push([
                Math.cos(angle) * factorScale,
                Math.sin(angle) * factorScale,
                vertex.x * factorScale,
                vertex.y * factorScale,
                vertex.z * factorScale
            ]);
        }
    }

    const edges: Array<[number, number]> = [];
    for (let polygonVertex = 0; polygonVertex < 8; polygonVertex++) {
        const nextPolygonVertex = (polygonVertex + 1) % 8;
        for (let dodecahedronVertex = 0; dodecahedronVertex < dodecahedronVertices.length; dodecahedronVertex++) {
            edges.push([
                polygonVertex * dodecahedronVertices.length + dodecahedronVertex,
                nextPolygonVertex * dodecahedronVertices.length + dodecahedronVertex
            ]);
        }
        for (const [from, to] of dodecahedronEdges) {
            edges.push([
                polygonVertex * dodecahedronVertices.length + from,
                polygonVertex * dodecahedronVertices.length + to
            ]);
        }
    }
    return { vertices, edges };
}

export function octagonalDodecahedralTegum5(): {
    vertices: Vec5[];
    edges: Array<[number, number]>;
} {
    const dodecahedron = new tesserxel.math.Polytope([5, 3]).getRegularPolytope();
    const dodecahedronVertices = dodecahedron[0] as unknown as tesserxel.math.Vec4[];
    const dodecahedronEdges = dodecahedron[1] as unknown as Array<[number, number]>;
    const vertices: Vec5[] = [];

    for (let i = 0; i < 8; i++) {
        const angle = 2 * Math.PI * i / 8;
        vertices.push([Math.cos(angle), Math.sin(angle), 0, 0, 0]);
    }
    for (const vertex of dodecahedronVertices) {
        vertices.push([0, 0, vertex.x, vertex.y, vertex.z]);
    }

    const edges: Array<[number, number]> = [];
    for (let i = 0; i < 8; i++) edges.push([i, (i + 1) % 8]);
    for (const [from, to] of dodecahedronEdges) edges.push([from + 8, to + 8]);
    for (let octagonVertex = 0; octagonVertex < 8; octagonVertex++) {
        for (let dodecahedronVertex = 0; dodecahedronVertex < dodecahedronVertices.length; dodecahedronVertex++) {
            edges.push([octagonVertex, dodecahedronVertex + 8]);
        }
    }
    return { vertices, edges };
}

export function decagonDuocone5(): {
    vertices: Vec5[];
    edges: Array<[number, number]>;
} {
    const vertices: Vec5[] = [];
    const offset = 1 / Math.sqrt(2);
    for (let i = 0; i < 10; i++) {
        const angle = 2 * Math.PI * i / 10;
        vertices.push([
            Math.cos(angle) * offset,
            Math.sin(angle) * offset,
            0,
            0,
            -offset
        ]);
    }
    for (let i = 0; i < 10; i++) {
        const angle = 2 * Math.PI * i / 10;
        vertices.push([
            0,
            0,
            Math.cos(angle) * offset,
            Math.sin(angle) * offset,
            offset
        ]);
    }

    const edges: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
        edges.push([i, (i + 1) % 10]);
        edges.push([i + 10, (i + 1) % 10 + 10]);
    }
    for (let first = 0; first < 10; first++) {
        for (let second = 0; second < 10; second++) {
            edges.push([first, second + 10]);
        }
    }
    return { vertices, edges };
}

export function truncatedDemicube5(truncation: number): {
    vertices: Vec5[];
    edges: Array<[number, number]>;
} {
    if (!(truncation > 0 && truncation < 1)) throw new Error("The truncation parameter must be between 0 and 1.");
    const baseVertices = demicubeVertices();
    const baseEdges = demicubeEdges();
    const vertices: Vec5[] = [];
    const vertexAtDirectedEdge = new Map<string, number>();
    const incidentEdges = baseVertices.map(() => [] as number[]);

    for (const [from, to] of baseEdges) {
        for (const [start, end] of [[from, to], [to, from]]) {
            const dot = Math.max(-1, Math.min(1, baseVertices[start].reduce(
                (sum, component, i) => sum + component * baseVertices[end][i], 0
            )));
            const angle = Math.acos(dot);
            const fromScale = Math.sin((1 - truncation) * angle) / Math.sin(angle);
            const toScale = Math.sin(truncation * angle) / Math.sin(angle);
            const vertex = normalize5(baseVertices[start].map((component, i) =>
                fromScale * component + toScale * baseVertices[end][i]
            ) as Vec5);
            vertexAtDirectedEdge.set(`${start}:${end}`, vertices.push(vertex) - 1);
            incidentEdges[start].push(end);
        }
    }

    const edges: Array<[number, number]> = [];
    for (const [from, to] of baseEdges) {
        edges.push([vertexAtDirectedEdge.get(`${from}:${to}`)!, vertexAtDirectedEdge.get(`${to}:${from}`)!]);
    }
    for (let center = 0; center < incidentEdges.length; center++) {
        const neighbors = incidentEdges[center];
        for (let i = 0; i < neighbors.length; i++) {
            for (let j = i + 1; j < neighbors.length; j++) {
                const a = baseVertices[neighbors[i]];
                const b = baseVertices[neighbors[j]];
                const dot = a.reduce((sum, component, axis) => sum + component * b[axis], 0);
                if (dot <= 0) continue;
                edges.push([
                    vertexAtDirectedEdge.get(`${center}:${neighbors[i]}`)!,
                    vertexAtDirectedEdge.get(`${center}:${neighbors[j]}`)!
                ]);
            }
        }
    }
    if (vertices.length !== 160 || edges.length !== 560) {
        throw new Error(`Unexpected truncated 5-demicube topology: ${vertices.length} vertices, ${edges.length} edges.`);
    }
    return { vertices, edges };
}

export function truncatedRegularPolytope5(schlafli: number[], truncation: number): {
    vertices: Vec5[];
    edges: Array<[number, number]>;
} {
    if (schlafli.length !== 4) throw new Error("A 5D Coxeter-Schläfli symbol must contain four values.");
    if (!(truncation > 0 && truncation < 1)) throw new Error("The truncation parameter must be between 0 and 1.");
    const symbol = schlafli.join(",");
    let baseVertices: Vec5[];
    let baseEdges: Array<[number, number]>;
    let vertexFigure: "simplex" | "orthoplex";
    if (symbol === "4,3,3,3") {
        baseVertices = pentaractVertices();
        baseEdges = pentaractEdges();
        vertexFigure = "simplex";
    } else if (symbol === "3,3,3,3") {
        baseVertices = fiveSimplexVertices();
        baseEdges = fiveSimplexEdges();
        vertexFigure = "simplex";
    } else if (symbol === "3,3,3,4") {
        baseVertices = fiveOrthoplexVertices();
        baseEdges = fiveOrthoplexEdges();
        vertexFigure = "orthoplex";
    } else {
        throw new Error(`Unsupported regular 5D polytope symbol: ${symbol}`);
    }

    const polytope = new tesserxel.math.Polytope(schlafli);
    const generators = Array.from({ length: 5 }, (_, i) => `${i}`);
    const subgroups: string[][] = [];
    for (let omitted = 0; omitted < 5; omitted++) {
        subgroups.push(generators.filter((_, i) => i !== omitted));
    }
    for (let omitted = 0; omitted < 4; omitted++) {
        subgroups.push(generators.slice(1).filter((_, i) => i !== omitted));
    }
    const structure = polytope.getStructures(subgroups);
    const cosetVertexCount = structure[5].cosetTable.length;
    const cosetEdgeCount = [
        ...polytope.generateFaceLinkTable(
            structure[6].cosetTable.length,
            structure[6].subGroupTable,
            structure[5].subGroupTable
        ),
        ...polytope.generateFaceLinkTable(
            structure[1].cosetTable.length,
            structure[1].subGroupTable,
            structure[5].subGroupTable
        )
    ].length;

    const vertices: Vec5[] = [];
    const vertexAtDirectedEdge = new Map<string, number>();
    const incidentEdges = baseVertices.map(() => [] as number[]);
    for (const [from, to] of baseEdges) {
        for (const [start, end] of [[from, to], [to, from]]) {
            const dot = Math.max(-1, Math.min(1, baseVertices[start].reduce(
                (sum, component, i) => sum + component * baseVertices[end][i], 0
            )));
            const angle = Math.acos(dot);
            const fromScale = Math.sin((1 - truncation) * angle) / Math.sin(angle);
            const toScale = Math.sin(truncation * angle) / Math.sin(angle);
            const vertex = normalize5(baseVertices[start].map((component, i) =>
                fromScale * component + toScale * baseVertices[end][i]
            ) as Vec5);
            const index = vertices.push(vertex) - 1;
            vertexAtDirectedEdge.set(`${start}:${end}`, index);
            incidentEdges[start].push(end);
        }
    }

    const edges: Array<[number, number]> = [];
    for (const [from, to] of baseEdges) {
        edges.push([vertexAtDirectedEdge.get(`${from}:${to}`)!, vertexAtDirectedEdge.get(`${to}:${from}`)!]);
    }
    for (let center = 0; center < incidentEdges.length; center++) {
        const neighbors = incidentEdges[center];
        for (let i = 0; i < neighbors.length; i++) {
            for (let j = i + 1; j < neighbors.length; j++) {
                if (vertexFigure === "orthoplex" && Math.floor(neighbors[i] / 2) === Math.floor(neighbors[j] / 2)) continue;
                edges.push([
                    vertexAtDirectedEdge.get(`${center}:${neighbors[i]}`)!,
                    vertexAtDirectedEdge.get(`${center}:${neighbors[j]}`)!
                ]);
            }
        }
    }
    if (vertices.length !== cosetVertexCount || edges.length !== cosetEdgeCount) {
        throw new Error(`Coset enumeration mismatch for truncated ${symbol}: ${vertices.length}/${cosetVertexCount} vertices, ${edges.length}/${cosetEdgeCount} edges.`);
    }
    return {
        vertices,
        edges
    };
}

export function normalize5(v: Vec5): Vec5 {
    const length = Math.hypot(...v);
    return [v[0] / length, v[1] / length, v[2] / length, v[3] / length, v[4] / length];
}

export function projectStereographic(v: Vec5): Vec4Tuple {
    const denominator =1 - v[4];
    let x = v[0] / denominator;
    let y = v[1] / denominator;
    let z = v[2] / denominator;
    let w = v[3] / denominator;
    return [x, y, z, w];
}
