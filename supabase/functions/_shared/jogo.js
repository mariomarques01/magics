var ELEMENTS = [
	"fire",
	"water",
	"earth",
	"air"
];
var WEAKNESS = {
	ice: 0,
	lava: 1,
	stone: 2,
	fog: 3
};
var GROUND = {
	[0]: "ember",
	[1]: "puddle",
	[2]: "plant"
};
var REACTION = {
	plant: {
		el: 0,
		kind: "burn"
	},
	puddle: {
		el: 3,
		kind: "shock"
	},
	ember: {
		el: 1,
		kind: "steam"
	}
};
var TRACE = {
	ice: "puddle",
	lava: "ember"
};
var EMBER_TURNS = 4;
var SPRING = {
	P: "plant",
	W: "puddle",
	E: "ember"
}, SPRING_TURNS = 2;
var STAR_EVERY = 4, STAR_TURNS = 4, STAR_GIFT = Math.ceil(22.5);
var FLIGHT = .55;
var LINE_STEP = .035;
function mulberry(seed) {
	let a = seed >>> 0;
	return () => {
		a = a + 0x6d2b79f5 | 0;
		let t = Math.imul(a ^ a >>> 15, 1 | a);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var SOIL = {
	p: "plant",
	w: "puddle",
	e: "ember"
};
var nextId = 1;
var dist = (x, y) => Math.sqrt(x * x + y * y);
var isElement = (p) => !!p && p.type <= 3;
var Board = class {
	constructor(level, rng = Math.random) {
		this.rng = rng;
		this.h = level.map.length;
		this.w = level.map[0].length;
		this.moves = level.moves;
		this.score = 0;
		this.chain = 0;
		this.count = {
			fire: 0,
			water: 0,
			earth: 0,
			air: 0,
			ice: 0,
			stone: 0,
			lava: 0,
			fog: 0,
			rune: 0,
			relic: 0,
			seal: 0,
			plant: 0,
			burn: 0,
			shock: 0,
			steam: 0
		};
		this.living = !!level.living;
		this.reacts = 0;
		this.power = level.power ? [
			0,
			0,
			0,
			0
		] : null;
		this.star = null;
		this.starIn = level.radiant ? 3 : 1e400;
		this.cells = [];
		const initial = { ...this.count };
		for (const row of level.map) for (const ch of row) {
			const c = {
				void: false,
				piece: null,
				blocker: null,
				hp: 0,
				fog: false,
				rune: 0,
				ground: null,
				life: 0
			};
			if (ch === "#") c.void = true;
			else if ("123".includes(ch)) {
				c.blocker = "ice";
				c.hp = +ch;
				initial.ice++;
			} else if ("abc".includes(ch)) {
				c.blocker = "stone";
				c.hp = "abc".indexOf(ch) + 1;
				initial.stone++;
			} else if (ch in SPRING) {
				c.blocker = "spring";
				c.hp = 1;
				c.source = SPRING[ch];
			} else if (ch === "s" || ch === "S") {
				c.blocker = "seal";
				c.hp = ch === "s" ? 1 : 2;
				initial.seal++;
			} else if (ch === "l") {
				c.blocker = "lava";
				c.hp = 2;
				initial.lava++;
			} else {
				if (ch === "f" || ch === "F") {
					c.fog = true;
					initial.fog++;
				}
				if (ch === "r" || ch === "F") c.rune = 1;
				if (ch === "R") c.rune = 2;
				if (c.rune) initial.rune++;
				if (ch in SOIL) {
					c.ground = SOIL[ch];
					c.life = 1e400;
				}
				if (ch === "o") {
					c.piece = this.make(5);
					initial.relic++;
				}
			}
			this.cells.push(c);
		}
		this.goals = level.goals.map(([k, n]) => ({
			k,
			n: n ?? initial[k]
		}));
		this.fill();
	}
	make(type, special = null) {
		return {
			id: nextId++,
			type,
			special
		};
	}
	randType() {
		return Math.floor(this.rng() * 4);
	}
	idx(x, y) {
		return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x;
	}
	xy(i) {
		return [i % this.w, Math.floor(i / this.w)];
	}
	neighbors(i) {
		const [x, y] = this.xy(i);
		return [
			this.idx(x - 1, y),
			this.idx(x + 1, y),
			this.idx(x, y - 1),
			this.idx(x, y + 1)
		].filter((n) => n >= 0);
	}
	typeAt(x, y) {
		const i = this.idx(x, y);
		const p = i < 0 ? null : this.cells[i].piece;
		return isElement(p) ? p.type : -1;
	}
	movable(i) {
		const c = this.cells[i];
		return !!c && !!c.piece && !c.fog;
	}
	adjacent(a, b) {
		return this.neighbors(a).includes(b);
	}
	goalLeft(g) {
		return Math.max(0, g.k === "score" ? g.n - this.score : g.n - this.count[g.k]);
	}
	won() {
		return this.goals.every((g) => this.goalLeft(g) === 0);
	}
	fill() {
		for (let tries = 0; tries < 200; tries++) {
			this.cells.forEach((c, i) => {
				if (c.void || c.blocker || c.piece?.type === 5) return;
				const [x, y] = this.xy(i);
				const bad = /* @__PURE__ */ new Set();
				if (this.typeAt(x - 1, y) === this.typeAt(x - 2, y)) bad.add(this.typeAt(x - 1, y));
				if (this.typeAt(x, y - 1) === this.typeAt(x, y - 2)) bad.add(this.typeAt(x, y - 1));
				const d = this.typeAt(x - 1, y - 1);
				if (d >= 0 && d === this.typeAt(x - 1, y) && d === this.typeAt(x, y - 1)) bad.add(d);
				let t;
				do
					t = this.randType();
				while (bad.has(t));
				c.piece = this.make(t);
			});
			if (!this.findMatches().length && this.possibleMoves(1).length) return;
			for (const c of this.cells) if (isElement(c.piece)) c.piece = null;
		}
	}
	findMatches() {
		const runs = [];
		const scan = (outer, inner, at, dir) => {
			for (let o = 0; o < outer; o++) {
				let start = 0;
				for (let k = 1; k <= inner; k++) {
					const t = at(o, start);
					if (k < inner && t >= 0 && at(o, k) === t) continue;
					if (t >= 0 && k - start >= 3) {
						const cells = [];
						for (let j = start; j < k; j++) cells.push(dir === "h" ? o * this.w + j : j * this.w + o);
						runs.push({
							type: t,
							cells,
							dir
						});
					}
					start = k;
				}
			}
		};
		scan(this.h, this.w, (y, x) => this.typeAt(x, y), "h");
		scan(this.w, this.h, (x, y) => this.typeAt(x, y), "v");
		for (let y = 0; y + 1 < this.h; y++) for (let x = 0; x + 1 < this.w; x++) if (this.squareAt(x, y)) {
			const i = y * this.w + x;
			runs.push({
				type: this.typeAt(x, y),
				cells: [
					i,
					i + 1,
					i + this.w,
					i + this.w + 1
				],
				sq: true
			});
		}
		const groups = [];
		for (const r of runs) {
			const hit = groups.filter((g) => r.cells.some((c) => g.cells.has(c)));
			const g = {
				type: r.type,
				cells: new Set(r.cells),
				h: 0,
				v: 0,
				sq: !!r.sq
			};
			if (r.dir) g[r.dir] = r.cells.length;
			for (const o of hit) {
				o.cells.forEach((c) => g.cells.add(c));
				g.h = Math.max(g.h, o.h);
				g.v = Math.max(g.v, o.v);
				g.sq ||= o.sq;
				groups.splice(groups.indexOf(o), 1);
			}
			groups.push(g);
		}
		return groups;
	}
	squareAt(x, y) {
		const t = this.typeAt(x, y);
		return t >= 0 && this.typeAt(x + 1, y) === t && this.typeAt(x, y + 1) === t && this.typeAt(x + 1, y + 1) === t;
	}
	swapRaw(a, b) {
		const A = this.cells[a], B = this.cells[b];
		[A.piece, B.piece] = [B.piece, A.piece];
	}
	isCombo(a, b) {
		const p = this.cells[a].piece, q = this.cells[b].piece;
		if (p.type === 5 || q.type === 5) return false;
		return p.type === 4 || q.type === 4 || !!(p.special && q.special);
	}
	validSwap(a, b) {
		if (!this.movable(a) || !this.movable(b) || !this.adjacent(a, b)) return false;
		if (this.isCombo(a, b)) return true;
		if (this.cells[a].piece.type === this.cells[b].piece.type) return false;
		this.swapRaw(a, b);
		const ok = this.lineThrough(a) || this.lineThrough(b);
		this.swapRaw(a, b);
		return ok;
	}
	lineThrough(i) {
		const [x, y] = this.xy(i), t = this.typeAt(x, y);
		if (t < 0) return false;
		const run = (dx, dy) => {
			let n = 0;
			while (this.typeAt(x + dx * (n + 1), y + dy * (n + 1)) === t) n++;
			return n;
		};
		return run(-1, 0) + run(1, 0) >= 2 || run(0, -1) + run(0, 1) >= 2 || this.squareAt(x, y) || this.squareAt(x - 1, y) || this.squareAt(x, y - 1) || this.squareAt(x - 1, y - 1);
	}
	possibleMoves(limit = 1e400) {
		const out = [];
		for (let i = 0; i < this.cells.length && out.length < limit; i++) {
			const [x, y] = this.xy(i);
			for (const j of [this.idx(x + 1, y), this.idx(x, y + 1)]) if (j >= 0 && this.validSwap(i, j)) out.push([i, j]);
		}
		return out;
	}
	blast({ groups = [], seeds = null, swap = null, cast = null }) {
		const ev = {
			k: "blast",
			chain: this.chain,
			clears: [],
			fx: [],
			damage: [],
			runes: [],
			converts: [],
			created: [],
			popups: [],
			ground: [],
			reactions: []
		};
		const sow = this.living && this.sow;
		this.sow = false;
		const queue = [];
		const hurt = /* @__PURE__ */ new Set();
		const shielded = /* @__PURE__ */ new Set();
		const mult = Math.min(this.chain, 8);
		const push = (i, t, el, src) => {
			if (i >= 0) queue.push({
				i,
				t,
				el,
				src
			});
		};
		const pop = () => {
			let m = 0;
			for (let k = 1; k < queue.length; k++) if (queue[k].t < queue[m].t) m = k;
			return queue.splice(m, 1)[0];
		};
		const clearFog = (i, t, el) => {
			this.cells[i].fog = false;
			shielded.add(i);
			this.count.fog++;
			this.score += 100;
			ev.damage.push({
				i,
				kind: "fog",
				hp: 0,
				t,
				el
			});
		};
		const damage = (i, t, el, src) => {
			const key = i + ":" + src;
			if (hurt.has(key)) return;
			hurt.add(key);
			const c = this.cells[i], kind = c.blocker;
			if (kind === "spring") {
				const free = this.around(i).filter((n) => this.bare(n) && !settled.has(n));
				if (free.length) {
					setGround(free[Math.floor(this.rng() * free.length)], c.source, t + .12);
					ev.damage.push({
						i,
						kind,
						hp: 1,
						t,
						el
					});
				}
				return;
			}
			if (kind === "seal" && src[0] !== "r" && src !== "hammer") return;
			c.hp = Math.max(0, c.hp - (WEAKNESS[kind] === el ? 2 : 1));
			if (kind === "lava") this.lavaHit = true;
			if (!c.hp) {
				c.blocker = null;
				this.count[kind]++;
				shielded.add(i);
				if (this.living && TRACE[kind]) setGround(i, TRACE[kind], t + .12);
			}
			this.score += 100;
			ev.damage.push({
				i,
				kind,
				hp: c.hp,
				t,
				el,
				weak: WEAKNESS[kind] === el
			});
		};
		const settled = /* @__PURE__ */ new Set();
		const setGround = (i, to, t) => {
			const c = this.cells[i];
			settled.add(i);
			c.ground = to;
			c.life = to === "ember" ? EMBER_TURNS : 0;
			if (to === "plant") this.count.plant++;
			ev.ground.push({
				i,
				to,
				t
			});
		};
		const react = (i, t) => {
			const kind = this.cells[i].ground, { el, kind: name } = REACTION[kind], src = "r" + i + "@" + t;
			const cells = this.patch(i, kind === "puddle").map((q) => ({
				i: q.i,
				t: t + .12 + q.d * .07
			}));
			ev.reactions.push({
				kind: name,
				el,
				at: i,
				t,
				cells
			});
			this.reacts++;
			this.count[name] += cells.length;
			this.score += 60 * cells.length;
			for (const q of cells) {
				setGround(q.i, name === "burn" ? "ember" : null, q.t);
				push(q.i, q.t, el, src);
				const [x, y] = this.xy(q.i);
				if (name === "steam") for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) push(this.idx(x + dx, y + dy), q.t + .06, el, src);
				else for (const n of this.neighbors(q.i)) if (this.cells[n].blocker) push(n, q.t + .06, el, src);
			}
		};
		const spread = (i, t, max) => {
			const kind = this.cells[i].ground, free = this.neighbors(i).filter((n) => this.bare(n));
			for (const n of free.slice(0, max)) setGround(n, kind, t + .12);
		};
		const touch = (i, t, el, own) => {
			if (settled.has(i)) return;
			const g = this.cells[i].ground;
			if (g && REACTION[g].el === el) react(i, t);
			else if (g === "plant" && (el === 1 || el === 3) && own) spread(i, t, 2);
			else if (g === "ember" && el === 3 && own) spread(i, t, 2);
			else if (own && (sow || cast) && GROUND[el] && GROUND[el] !== g) setGround(i, GROUND[el], t + .1);
		};
		const remove = (i, t, el, src) => {
			const c = this.cells[i], p = c.piece;
			c.piece = null;
			if (isElement(p)) {
				this.count[ELEMENTS[p.type]]++;
				const lit = this.star?.id === p.id;
				if (lit) {
					this.star = null;
					ev.star = {
						i,
						el: p.type,
						t
					};
				}
				if (this.power && !cast) this.power[p.type] = Math.min(45, this.power[p.type] + (lit ? STAR_GIFT : 1));
			}
			const pts = 20 * (mult + 1);
			this.score += pts;
			ev.clears.push({
				i,
				piece: p,
				t,
				el
			});
			if (c.rune) {
				c.rune--;
				this.score += 100;
				if (!c.rune) this.count.rune++;
				ev.runes.push({
					i,
					left: c.rune,
					t
				});
			}
			if (this.living) touch(i, t, el, src?.[0] === "g" || src?.[0] === "c");
			return p;
		};
		const line = (i, dir, t, el) => {
			const [x, y] = this.xy(i);
			ev.fx.push({
				kind: "line",
				dir,
				x,
				y,
				t,
				el
			});
			const n = dir === "h" ? this.w : this.h, o = dir === "h" ? x : y;
			for (let k = 0; k < n; k++) push(dir === "h" ? this.idx(k, y) : this.idx(x, k), t + Math.abs(k - o) * LINE_STEP, el, `l${dir}${i}@${t}`);
		};
		const bomb = (i, r, t, el, el2, tag = "b") => {
			const [x, y] = this.xy(i);
			ev.fx.push({
				kind: "bomb",
				x,
				y,
				r,
				t,
				el,
				el2
			});
			for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) push(this.idx(x + dx, y + dy), t + .06 + .04 * dist(dx, dy), el, `${tag}${i}@${t}`);
		};
		const ofType = (type) => this.cells.flatMap((c, i) => c.piece?.type === type ? [i] : []);
		const chainBolts = (i, type, t, each) => {
			const [x, y] = this.xy(i);
			const targets = ofType(type).filter((j) => j !== i);
			targets.sort((a, b) => a - b);
			ev.fx.push({
				kind: "prism",
				x,
				y,
				t,
				el: type,
				targets,
				step: .035
			});
			targets.forEach((j, k) => each(j, t + .15 + k * .035));
		};
		const commonest = () => {
			const n = [
				0,
				0,
				0,
				0
			];
			for (const c of this.cells) if (isElement(c.piece)) n[c.piece.type]++;
			return n.indexOf(Math.max(...n));
		};
		const aimed = /* @__PURE__ */ new Set();
		const spirit = (i, t, el, carry = null, k = 0) => {
			const [x, y] = this.xy(i), at = t + FLIGHT + k * .12, f = {
				kind: "spirit",
				x,
				y,
				t: t + k * .12,
				el,
				carry,
				dur: FLIGHT,
				tx: x,
				ty: y
			};
			ev.fx.push(f);
			if (!k) for (const n of this.neighbors(i)) push(n, t + .05, el, `s${i}@${t}`);
			queue.push({
				i,
				t: at,
				el,
				src: `s${i}@${at}`,
				fly: f
			});
		};
		const land = (q) => {
			const i = this.target(q.el, aimed, settled);
			if (i < 0) return false;
			aimed.add(i);
			[q.fly.tx, q.fly.ty] = this.xy(i);
			q.i = i;
			const c = q.fly.carry;
			if (c === "b") bomb(i, 1, q.t, q.el);
			else if (c) line(i, c, q.t, q.el);
			return true;
		};
		const trigger = (i, p, t) => {
			if (p.special === "h" || p.special === "v") line(i, p.special, t, p.type);
			else if (p.special === "b") bomb(i, 1, t, p.type);
			else if (p.special === "s") spirit(i, t, p.type);
			else if (p.type === 4) {
				const el = commonest();
				chainBolts(i, el, t, (j, tj) => push(j, tj, el, "p" + i));
			}
		};
		if (seeds) seeds.forEach(([i, t, el, src]) => push(i, t, el, src ?? "seed"));
		if (cast) {
			const [i, el] = cast;
			ev.cast = {
				i,
				el
			};
			bomb(i, 1, .3, el, void 0, "c");
		}
		if (swap) {
			const [a, b] = swap;
			const p = this.cells[a].piece, q = this.cells[b].piece;
			const [bx, by] = this.xy(b);
			ev.combo = p.type <= 3 && q.type <= 3 ? [p.type, q.type] : [4, p.type === 4 ? q.type : p.type];
			remove(a, 0, p.type);
			remove(b, 0, q.type);
			if (p.type === 4 && q.type === 4) {
				ev.fx.push({
					kind: "nova",
					x: bx,
					y: by,
					t: 0
				});
				this.cells.forEach((_, i) => {
					const [x, y] = this.xy(i);
					push(i, .45 + .07 * dist(x - bx, y - by), 4, "nova");
				});
			} else if (p.type === 4 || q.type === 4) {
				const o = p.type === 4 ? q : p;
				if (!o.special) chainBolts(b, o.type, 0, (j, t) => push(j, t, o.type, "p"));
				else chainBolts(b, o.type, 0, (j, t) => {
					const cp = this.cells[j].piece;
					if (!cp.special) {
						const special = o.special === "b" || o.special === "s" ? o.special : this.rng() < .5 ? "h" : "v";
						cp.special = special;
						ev.converts.push({
							i: j,
							id: cp.id,
							special,
							t
						});
					}
					push(j, t + .7, o.type, "p");
				});
			} else if (p.special === "s" || q.special === "s") {
				if (p.special === q.special) for (let k = 0; k < 3; k++) spirit(b, .1, k % 2 ? p.type : q.type, null, k);
				else {
					const o = p.special === "s" ? q : p;
					spirit(b, .1, o.type, o.special);
				}
			} else {
				const bombs = (p.special === "b") + (q.special === "b");
				if (bombs === 2) bomb(b, 2, 0, q.type, p.type);
				else if (bombs === 1) {
					ev.fx.push({
						kind: "charge",
						x: bx,
						y: by,
						t: 0,
						el: q.type,
						el2: p.type
					});
					for (let d = -1; d <= 1; d++) {
						const r = this.idx(bx, by + d), c = this.idx(bx + d, by);
						if (r >= 0) line(r, "h", .2, d ? p.type : q.type);
						if (c >= 0) line(c, "v", .35, d ? q.type : p.type);
					}
				} else {
					line(b, "h", .05, q.type);
					line(b, "v", .05, p.type);
				}
			}
		}
		const creations = [];
		groups.forEach((g, gi) => {
			const cells = [...g.cells];
			for (const i of cells) push(i, 0, g.type, "g" + gi);
			let special = null;
			if (Math.max(g.h, g.v) >= 5) special = "p";
			else if (g.h && g.v) special = "b";
			else if (Math.max(g.h, g.v) === 4) special = this.lastDir ?? (this.rng() < .5 ? "h" : "v");
			else if (g.sq) special = "s";
			if (special) {
				const free = cells.filter((i) => !this.cells[i].fog);
				const at = free.find((i) => this.lastSwap?.includes(i)) ?? free[Math.floor(free.length / 2)];
				if (at !== void 0) creations.push({
					i: at,
					special,
					type: g.type,
					from: cells
				});
			}
			const pts = cells.length * 20 * (mult + 1) + (special ? 200 : 0);
			if (special) this.score += 200;
			const mid = cells.reduce((s, i) => {
				const [x, y] = this.xy(i);
				return [s[0] + x / cells.length, s[1] + y / cells.length];
			}, [0, 0]);
			ev.popups.push({
				x: mid[0],
				y: mid[1],
				pts,
				el: g.type
			});
			const near = new Set(cells.flatMap((i) => this.neighbors(i)).filter((i) => !g.cells.has(i)));
			for (const i of near) if (this.cells[i].blocker) damage(i, .05, g.type, "g" + gi);
			else if (this.cells[i].fog && g.type === 3) clearFog(i, .05, g.type);
		});
		while (queue.length) {
			const q = pop();
			if (q.fly && !land(q)) continue;
			const { i, t, el, src } = q;
			const c = this.cells[i];
			if (c.void) continue;
			if (c.blocker) {
				damage(i, t, el, src);
				continue;
			}
			if (c.fog) {
				clearFog(i, t, el);
				continue;
			}
			if (shielded.has(i) || !c.piece || c.piece.type === 5) continue;
			const p = remove(i, t, el, src);
			if (p.special || p.type === 4) trigger(i, p, t);
		}
		for (const { i, special, type, from } of creations) {
			if (this.cells[i].piece || this.cells[i].blocker) continue;
			const piece = special === "p" ? this.make(4) : this.make(type, special);
			this.cells[i].piece = piece;
			ev.created.push({
				i,
				piece,
				from,
				el: type
			});
		}
		this.lastDir = null;
		this.lastSwap = null;
		return ev;
	}
	target(el, taken, settled) {
		const need = new Set(this.goals.filter((g) => this.goalLeft(g) > 0).map((g) => g.k));
		let best = -1, top = -1;
		this.cells.forEach((c, i) => {
			if (c.void || c.source || taken.has(i) || c.piece?.type === 5 || !c.blocker && !c.piece) return;
			if (c.blocker === "seal") return;
			const kind = c.blocker ?? (c.fog ? "fog" : null), r = !kind && this.living && c.ground && !settled.has(i) && REACTION[c.ground].el === el ? REACTION[c.ground].kind : null;
			let v = this.rng();
			if (kind) v += (need.has(kind) ? 10 : 3) + (WEAKNESS[kind] === el ? 1 : 0);
			if (!kind && c.rune) v += need.has("rune") ? 10 : 0;
			if (r) v += need.has(r) ? 11 : 2;
			if (r && need.has("seal") && this.neighbors(i).some((n) => this.cells[n].blocker === "seal")) v += 12;
			if (!kind && c.piece.type <= 3 && need.has(ELEMENTS[c.piece.type])) v += 4;
			if (need.has("relic")) {
				const [x, y] = this.xy(i);
				for (let k = y - 1; k >= 0; k--) if (this.cells[k * this.w + x].piece?.type === 5) {
					v += 9 - (y - k);
					break;
				}
			}
			if (v > top) {
				top = v;
				best = i;
			}
		});
		return best;
	}
	around(i) {
		const [x, y] = this.xy(i), out = [];
		for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
			const n = this.idx(x + a, y + b);
			if (n >= 0 && n !== i) out.push(n);
		}
		return out;
	}
	bare(i) {
		const c = this.cells[i];
		return !c.void && !c.blocker && !c.ground;
	}
	patch(i, all = false) {
		const kind = this.cells[i].ground, seen = /* @__PURE__ */ new Map([[i, 0]]), q = [i];
		while (q.length) {
			const a = q.shift();
			for (const n of this.neighbors(a)) if (!seen.has(n) && this.cells[n].ground === kind) {
				seen.set(n, seen.get(a) + 1);
				q.push(n);
			}
		}
		if (all) {
			const [x, y] = this.xy(i);
			this.cells.forEach((c, j) => {
				if (c.ground === kind && !seen.has(j)) {
					const [a, b] = this.xy(j);
					seen.set(j, Math.abs(a - x) + Math.abs(b - y));
				}
			});
		}
		return [...seen].map(([j, d]) => ({
			i: j,
			d
		}));
	}
	live() {
		const changes = [], plants = [];
		this.cells.forEach((c, i) => {
			if (c.source && ++c.life >= SPRING_TURNS) {
				c.life = 0;
				const free = this.around(i).filter((n) => this.bare(n));
				if (free.length) {
					const n = free[Math.floor(this.rng() * free.length)], q = this.cells[n];
					q.ground = c.source;
					q.life = 5;
					if (c.source === "plant") this.count.plant++;
					changes.push({
						i: n,
						to: c.source,
						t: 0
					});
				}
			}
			if (c.ground === "ember" && --c.life <= 0) {
				c.ground = null;
				changes.push({
					i,
					to: null,
					t: 0
				});
			}
			if (c.ground === "plant") {
				for (const n of this.neighbors(i)) if (this.bare(n)) plants.push(n);
			}
		});
		if (plants.length) {
			const n = plants[Math.floor(this.rng() * plants.length)];
			this.cells[n].ground = "plant";
			this.count.plant++;
			changes.push({
				i: n,
				to: "plant",
				t: 0
			});
		}
		return changes;
	}
	settle() {
		const paths = /* @__PURE__ */ new Map();
		const fresh = [];
		const log = (p, x, y, tick, from) => {
			if (!paths.has(p.id)) paths.set(p.id, {
				piece: p,
				path: [[
					from[0],
					from[1],
					tick
				]]
			});
			const path = paths.get(p.id).path, last = path[path.length - 1];
			if (last[2] < tick) path.push([
				last[0],
				last[1],
				tick
			]);
			path.push([
				x,
				y,
				tick + 1
			]);
		};
		const feeder = (x, y) => {
			let gap = false;
			for (let k = y - 1; k >= 0; k--) {
				const c = this.cells[k * this.w + x];
				if (c.void) continue;
				if (c.blocker || c.fog) return "dry";
				if (c.piece) return gap ? "wait" : k * this.w + x;
				gap = true;
			}
			return gap ? "wait" : "spawn";
		};
		let tick = 0;
		for (; tick < 200; tick++) {
			let moved = false;
			const done = /* @__PURE__ */ new Set();
			for (let y = this.h - 1; y >= 0; y--) for (let x = 0; x < this.w; x++) {
				const i = y * this.w + x, c = this.cells[i];
				if (c.void || c.blocker || c.piece) continue;
				let f = feeder(x, y);
				if (f === "wait") {
					moved = true;
					continue;
				}
				if (f === "spawn") {
					c.piece = this.make(this.randType());
					fresh.push(c.piece);
					log(c.piece, x, y, tick, [x, y - 1]);
					done.add(c.piece.id);
					moved = true;
					continue;
				}
				if (f === "dry") {
					const opts = [this.idx(x - 1, y - 1), this.idx(x + 1, y - 1)].filter((j) => j >= 0 && this.movable(j) && !done.has(this.cells[j].piece.id));
					if (!opts.length) continue;
					f = opts[Math.floor(this.rng() * opts.length)];
				}
				const p = this.cells[f].piece;
				if (done.has(p.id)) {
					moved = true;
					continue;
				}
				this.cells[f].piece = null;
				c.piece = p;
				log(p, x, y, tick, this.xy(f));
				done.add(p.id);
				moved = true;
			}
			if (!moved) break;
		}
		const freshAt = /* @__PURE__ */ new Map();
		this.cells.forEach((c, i) => {
			if (c.piece && fresh.includes(c.piece)) freshAt.set(i, c.piece);
		});
		for (const [i, p] of freshAt) if (this.lineThrough(i) && this.rng() < .8) {
			const s = this.randType();
			for (let k = 0; k < 4 && this.lineThrough(i); k++) p.type = (s + k) % 4;
		}
		return {
			k: "fall",
			paths: [...paths.values()],
			ticks: tick
		};
	}
	takeRelics() {
		const out = [];
		this.cells.forEach((c, i) => {
			if (c.piece?.type !== 5) return;
			const [x, y] = this.xy(i);
			for (let k = y + 1; k < this.h; k++) if (!this.cells[k * this.w + x].void) return;
			out.push({
				i,
				piece: c.piece
			});
			c.piece = null;
			this.count.relic++;
			this.score += 1e3;
		});
		return out;
	}
	*fall() {
		for (;;) {
			const f = this.settle();
			if (f.paths.length) yield f;
			const relics = this.takeRelics();
			if (!relics.length) return;
			yield {
				k: "relics",
				relics
			};
		}
	}
	*cascade() {
		for (;;) {
			const groups = this.findMatches();
			if (!groups.length) return;
			yield this.blast({ groups });
			this.chain++;
			yield* this.fall();
		}
	}
	*play(a, b, free = false) {
		if (!this.movable(a) || !this.movable(b) || !this.adjacent(a, b)) return false;
		if (!this.validSwap(a, b) && !free) {
			yield {
				k: "swap",
				a,
				b,
				ok: false
			};
			return false;
		}
		const combo = this.isCombo(a, b);
		this.swapRaw(a, b);
		if (!free) this.moves--;
		this.chain = 0;
		this.lavaHit = false;
		this.reacts = 0;
		yield {
			k: "swap",
			a,
			b,
			ok: true
		};
		this.sow = true;
		this.lastSwap = [b, a];
		this.lastDir = Math.abs(a - b) === 1 ? "h" : "v";
		if (combo) {
			yield this.blast({ swap: [a, b] });
			this.chain++;
		}
		yield* this.fall();
		yield* this.cascade();
		yield* this.endTurn(free);
		return true;
	}
	*smash(i) {
		const c = this.cells[i];
		if (c.void || c.source || c.piece?.type === 5) return false;
		this.chain = 0;
		if (c.blocker) c.hp = 1;
		yield this.blast({ seeds: [[
			i,
			.05,
			c.piece ? Math.min(c.piece.type, 4) : 2,
			"hammer"
		]] });
		this.chain++;
		yield* this.fall();
		yield* this.cascade();
		yield* this.endTurn(true);
		return true;
	}
	canCast(i, el) {
		const c = this.cells[i];
		return !!c && !c.void && this.power?.[el] >= 45;
	}
	*cast(i, el) {
		if (!this.canCast(i, el)) return false;
		this.power[el] = 0;
		this.chain = 0;
		this.reacts = 0;
		yield this.blast({ cast: [i, el] });
		this.chain++;
		yield* this.fall();
		yield* this.cascade();
		yield* this.endTurn(true);
		return true;
	}
	twinkle() {
		if (this.star) {
			if (this.cells.some((c) => c.piece?.id === this.star.id) && --this.star.left > 0) return {
				k: "star",
				id: this.star.id,
				left: this.star.left
			};
			this.star = null;
			this.starIn = STAR_EVERY;
			return {
				k: "star",
				id: null
			};
		}
		if (--this.starIn > 0) return null;
		const pool = this.cells.flatMap((c, i) => this.movable(i) && isElement(c.piece) && !c.piece.special && !(this.power?.[c.piece.type] >= 45) ? [i] : []);
		if (!pool.length) return null;
		const i = pool[Math.floor(this.rng() * pool.length)];
		this.star = {
			id: this.cells[i].piece.id,
			left: STAR_TURNS
		};
		this.starIn = STAR_EVERY;
		return {
			k: "star",
			id: this.star.id,
			left: STAR_TURNS,
			fresh: true,
			i
		};
	}
	*endTurn(free) {
		if (this.won()) return;
		if (!free && this.reacts > 1) {
			const n = Math.min(this.reacts - 1, 2);
			this.moves += n;
			yield {
				k: "bonus",
				n
			};
		}
		if (!free && this.living) {
			const changes = this.live();
			if (changes.length) yield {
				k: "ground",
				changes
			};
			if (this.won()) return;
		}
		if (!free && !this.lavaHit) {
			const opts = [];
			this.cells.forEach((c, i) => {
				if (c.blocker !== "lava") return;
				for (const n of this.neighbors(i)) if (this.movable(n) && isElement(this.cells[n].piece) && !this.cells[n].piece.special) opts.push([i, n]);
			});
			if (opts.length) {
				const [from, to] = opts[Math.floor(this.rng() * opts.length)];
				const c = this.cells[to], piece = c.piece;
				c.piece = null;
				c.blocker = "lava";
				c.hp = 2;
				c.ground = null;
				yield {
					k: "lava",
					from,
					to,
					piece
				};
			}
		}
		if (!free) {
			const s = this.twinkle();
			if (s) yield s;
		}
		if (!this.possibleMoves(1).length) yield* this.shuffle();
	}
	gift(list) {
		const free = this.cells.flatMap((c, i) => c.piece && isElement(c.piece) && !c.piece.special && !c.fog ? [i] : []), got = [];
		for (const s of list) {
			if (!free.length) break;
			const i = free.splice(Math.floor(this.rng() * free.length), 1)[0], c = this.cells[i];
			if (s === "p") c.piece = this.make(4);
			else c.piece.special = s === "h" && this.rng() < .5 ? "v" : s;
			got.push(i);
		}
		return got;
	}
	*shuffle() {
		const slots = [];
		this.cells.forEach((c, i) => {
			if (this.movable(i) && c.piece.type !== 5) slots.push(i);
		});
		const pieces = slots.map((i) => this.cells[i].piece);
		for (let tries = 0; tries < 300; tries++) {
			for (let k = pieces.length - 1; k > 0; k--) {
				const j = Math.floor(this.rng() * (k + 1));
				[pieces[k], pieces[j]] = [pieces[j], pieces[k]];
			}
			if (tries > 150) {
				for (const p of pieces) if (isElement(p) && !p.special) p.type = this.randType();
			}
			slots.forEach((i, k) => {
				this.cells[i].piece = pieces[k];
			});
			if (!this.findMatches().length && this.possibleMoves(1).length) break;
		}
		yield {
			k: "shuffle",
			at: slots.map((i) => ({
				i,
				piece: this.cells[i].piece
			}))
		};
		this.chain = 0;
		yield* this.cascade();
	}
	*finale() {
		this.star = null;
		this.power = null;
		this.chain = 1;
		if (this.moves > 0) {
			const pool = this.cells.flatMap((c, i) => this.movable(i) && isElement(c.piece) && !c.piece.special ? [i] : []);
			const picks = [];
			while (this.moves > 0 && pool.length && picks.length < 14) {
				const i = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
				const r = this.rng(), p = this.cells[i].piece;
				p.special = r < .4 ? "h" : r < .8 ? "v" : "b";
				picks.push({
					i,
					id: p.id,
					special: p.special,
					t: picks.length * .09
				});
				this.moves--;
				this.score += 500;
			}
			this.score += this.moves * 500;
			this.moves = 0;
			yield {
				k: "finale",
				picks
			};
		}
		for (let guard = 0; guard < 12; guard++) {
			const s = this.cells.flatMap((c, i) => c.piece && !c.fog && (c.piece.special || c.piece.type === 4) ? [i] : []);
			if (!s.length) break;
			yield this.blast({ seeds: s.map((i, k) => [
				i,
				k * .12,
				this.cells[i].piece.type,
				"end" + k
			]) });
			yield* this.fall();
			yield* this.cascade();
		}
	}
};
// src/core/dailies.js
var D = (moves, goals, stars, map) => ({
	moves,
	goals,
	stars,
	map: map.split(" "),
	living: true,
	power: true,
	radiant: true
});
var DAILY = [
	D(18, [["burn", 45], ["earth", 40]], [
		9500,
		21e3,
		3e4
	], "##....## ........ ...pp... ...pp... ...pp... ...pp... ...pp... ##.pp.##"),
	D(18, [["shock", 25], ["water", 35]], [
		8e3,
		17500,
		27500
	], "##....## #......# ........ ........ .ww..ww. .ww..ww. #......# ##....##"),
	D(13, [["relic"], ["fog"]], [
		5e3,
		11500,
		16e3
	], ".o....o. ........ ........ ...##... .ff##ff. .ff..ff. ........ ........"),
	D(16, [["rune"], ["steam", 55]], [
		1e4,
		22e3,
		3e4
	], "........ ........ ........ .eeeeee. ........ RReeeeRR #R....R# #R....R#"),
	D(17, [["lava"], ["fire", 65]], [
		7500,
		16500,
		21500
	], "........ ........ ...ll... ..l##l.. ...##... ........ ........ ........"),
	D(17, [["seal"], ["burn", 40]], [
		9500,
		21e3,
		31e3
	], "........ ........ .S....S. #SppppS# #S....S# .pppppp. ........ ........"),
	D(16, [
		["relic"],
		["seal"],
		["burn", 40]
	], [
		9500,
		21500,
		3e4
	], ".o.##.o. ...##... ...ss... ..ssss.. ........ pp....pp pp....pp pp....pp"),
	D(16, [["rune"], ["burn", 45]], [
		11e3,
		24e3,
		35500
	], "........ ........ ...rr... ..prrp.. .pprrpp. pp.rr.pp p..rr..p ...rr..."),
	D(16, [["ice"], ["shock", 30]], [
		8500,
		18500,
		29500
	], "#......# #......# 2......2 2......2 2ww..ww2 2ww..ww2 #......# #......#"),
	D(15, [["relic"], ["stone"]], [
		7e3,
		16e3,
		21e3
	], ".o.##.o. ...oo... ...bb... ..bbbb.. .bb..bb. ........ ........ ...##..."),
	D(15, [["stone"], ["steam", 60]], [
		8e3,
		18e3,
		25e3
	], "...##... ...##... .eebbee. E..bb..E ...bb... .eebbee. ........ ........"),
	D(16, [
		["fog"],
		["stone"],
		["air", 70]
	], [
		8500,
		19e3,
		26500
	], "........ ........ bf....fb bf....fb bf....fb bf....fb #f....f# #f....f#"),
	D(23, [["seal"], ["shock", 30]], [
		10500,
		23e3,
		33500
	], "........ ........ .w.SS.w. .wSSSSw. .w....w. ........ #......# #wwwwww#"),
	D(16, [
		["ice"],
		["rune"],
		["shock", 30]
	], [
		8500,
		19e3,
		26500
	], "...##... ........ ww.11.ww wwR11Rww .RR11RR. RR.11.RR R..11..R ...##..."),
	D(14, [["stone"], ["burn", 45]], [
		7e3,
		15500,
		22e3
	], "........ ........ ...##... ..pbbp.. .ppbbpp. P.p##p.P ...bb... ...bb..."),
	D(17, [["rune"], ["shock", 50]], [
		8e3,
		17500,
		25e3
	], "........ ........ r..##..r r.wwww.r rww..wwr rwW##Wwr r......r r......r"),
	D(14, [["relic"], ["ice"]], [
		7e3,
		16e3,
		22e3
	], "##.oo.## .o....o. ...22... ..2222.. .22..22. 2......2 ........ ##....##"),
	D(14, [["ice"], ["steam", 45]], [
		7500,
		17e3,
		23e3
	], "...##... ...##... 11eeee11 11eeee11 ..eeee.. ........ ........ ........"),
	D(12, [["lava"], ["rune"]], [
		7500,
		17e3,
		23e3
	], "........ ........ ll....ll rr....rr ........ RR....RR RR....RR R......R"),
	D(15, [["seal"], ["steam", 60]], [
		8e3,
		18e3,
		24500
	], "##....## #......# eessssee eessssee E.s..s.E ........ #......# ##....##"),
	D(15, [
		["stone"],
		["fog"],
		["steam", 45]
	], [
		8500,
		19e3,
		28e3
	], "........ ........ ........ #aaaaaa# #eeeeee# fae..eaf ff....ff ff....ff"),
	D(16, [["burn", 45], ["earth", 40]], [
		11500,
		26e3,
		38500
	], "........ ........ ........ ........ pppppppp ........ ........ ........"),
	D(14, [["shock", 25], ["water", 30]], [
		6e3,
		13e3,
		21500
	], "........ ........ ...ww... #.wwww.# #ww..ww# w......w ........ ........"),
	D(12, [["relic"], ["fog"]], [
		5500,
		12500,
		19e3
	], ".o....o. ........ ...ff... #.ffff.# #ff..ff# f......f ........ ........"),
	D(15, [["rune"], ["steam", 55]], [
		9500,
		21e3,
		28e3
	], "........ ........ R..ee..R R.eeee.R ReeeeeeR R......R #......# #RRRRRR#"),
	D(14, [["lava"], ["fire", 70]], [
		7500,
		17e3,
		23500
	], "##....## #......# l......l l......l l......l ........ #......# ##....##"),
	D(13, [["seal"], ["burn", 30]], [
		6e3,
		13500,
		2e4
	], "#......# #......# ...ss... ...ss... ...ss... ...ss... #pppppp# #pppppp#"),
	D(19, [
		["relic"],
		["seal"],
		["burn", 45]
	], [
		1e4,
		22500,
		30500
	], ".o.##.o. ...oo... .p....p. .ssssss. .p....p. .s....s. .p....p. .p.##.p."),
	D(15, [["rune"], ["burn", 40]], [
		10500,
		23500,
		31e3
	], "........ ........ ..RRRR.. ..RRRR.. .pRRRRp. ppRRRRpp #p....p# #p....p#"),
	D(17, [["ice"], ["shock", 35]], [
		9e3,
		19500,
		28500
	], "##....## ........ .w....w. .w....w. .w....w. .w....w. 11111111 ##1111##"),
	D(12, [["relic"], ["stone"]], [
		6e3,
		13e3,
		18e3
	], ".o.##.o. ...oo... ........ ........ aaaaaaaa ........ ........ ...##..."),
	D(17, [["stone"], ["steam", 55]], [
		9e3,
		19500,
		28e3
	], "........ ........ ..aaaa.. #.aaaa.# #......# ........ ........ eeeeeeee"),
	D(15, [
		["fog"],
		["stone"],
		["air", 40]
	], [
		5500,
		12e3,
		16e3
	], "........ ........ ...##... ..ffff.. .ff..ff. ff.##.ff ........ aaaaaaaa"),
	D(23, [["seal"], ["shock", 30]], [
		12e3,
		27e3,
		36500
	], "........ ........ ..ssss.. ..ssss.. ........ ........ ........ wwwwwwww"),
	D(15, [
		["ice"],
		["rune"],
		["shock", 25]
	], [
		6500,
		14e3,
		2e4
	], "........ ........ rrrwwrrr r22##22r .wR##Rw. .222222. wwwwwwww ........"),
	D(13, [["stone"], ["burn", 80]], [
		11500,
		25500,
		34e3
	], "##....## ........ .aPppPa. ..pppp.. .pp..pp. paa..aap ........ ##....##"),
	D(15, [["rune"], ["shock", 50]], [
		7e3,
		15500,
		22500
	], "........ ........ .RR##RR. ..WwwW.. .ww..ww. wRR##RRw w......w ........"),
	D(12, [["relic"], ["ice"]], [
		6500,
		14500,
		20500
	], ".o.oo.o. ........ ...11... ..1111.. .11..11. ........ #......# #......#"),
	D(16, [["ice"], ["steam", 40]], [
		7e3,
		16e3,
		20500
	], "........ ........ .22##22. ...ee... ...ee... .22##22. ...ee... ...ee..."),
	D(12, [["lava"], ["rune"]], [
		7e3,
		15e3,
		22500
	], "##....## ........ ........ .R.RR.R. lll..lll .R.RR.R. R.R..R.R ##.RR.##"),
	D(16, [["seal"], ["steam", 50]], [
		9e3,
		19500,
		25e3
	], "........ ........ E..ee..E ..eeee.. .SS..SS. eSS..SSe e......e ........"),
	D(16, [
		["stone"],
		["fog"],
		["steam", 35]
	], [
		7e3,
		16e3,
		22500
	], "...##... ........ .bffffb. .bffffb. .bffffb. ebffffbe eb....be ee.##.ee"),
	D(18, [["burn", 45], ["earth", 30]], [
		9500,
		21500,
		30500
	], "##....## #......# p......p p......p p......p p......p #......# ##....##"),
	D(16, [["shock", 30], ["water", 30]], [
		9e3,
		19500,
		32500
	], "........ ........ .w....w. .w....w. .w....w. .w....w. .w....w. .w....w."),
	D(12, [["relic"], ["fog"]], [
		5500,
		12e3,
		16500
	], ".o.##.o. ...##... ........ ........ .ff..ff. .ff..ff. ........ ........"),
	D(16, [["rune"], ["steam", 40]], [
		7500,
		16500,
		23500
	], "........ ........ ...##... .RRRRRR. ........ eRR##RRe ee....ee ee....ee"),
	D(14, [["lava"], ["fire", 70]], [
		8e3,
		18e3,
		23500
	], "........ ........ ........ #......# #llllll# ........ ........ ........"),
	D(16, [["seal"], ["burn", 45]], [
		1e4,
		22e3,
		31e3
	], "#......# #......# .S.pp.S. .SppppS. .SppppS. .S....S. #S....S# #p....p#"),
	D(15, [
		["relic"],
		["seal"],
		["burn", 40]
	], [
		10500,
		23e3,
		32500
	], "##....## .o....o. ...pp... .spssps. spppppps ..p..p.. ........ ##....##"),
	D(14, [["rune"], ["burn", 35]], [
		9e3,
		2e4,
		28500
	], "........ ........ ........ ........ .rr..rr. .rr..rr. pppppppp pp....pp"),
	D(14, [["ice"], ["shock", 35]], [
		9e3,
		19500,
		27500
	], "........ ........ 2w....w2 2w....w2 2w....w2 2w....w2 2w....w2 2w....w2"),
	D(12, [["relic"], ["stone"]], [
		6e3,
		13500,
		18e3
	], ".o.##.o. ...oo... ........ ........ .aa..aa. .aa..aa. ........ ...##..."),
	D(16, [["stone"], ["steam", 70]], [
		1e4,
		22500,
		31e3
	], "##....## #......# EbbeebbE ..eeee.. ..eeee.. .bbeebb. #......# ##....##"),
	D(16, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		5500,
		12500,
		16500
	], "........ ........ ...aa... ..a##a.. .aa##aa. ffa..aff ff....ff f......f"),
	D(17, [["seal"], ["shock", 25]], [
		9e3,
		2e4,
		27500
	], "........ ........ .sswwss. ..wwww.. ..wwww.. .sswwss. ........ ........"),
	D(15, [
		["ice"],
		["rune"],
		["shock", 30]
	], [
		8e3,
		18e3,
		24500
	], "##....## ........ r......r r222222r r.wwww.r r222222r r.w..w.r ##.ww.##"),
	D(15, [["stone"], ["burn", 65]], [
		11500,
		25e3,
		33500
	], "##....## ........ P......P ........ bbbbbbbb pp....pp pp....pp ##....##"),
	D(15, [["rune"], ["shock", 45]], [
		7500,
		16500,
		23500
	], "........ ........ RRwwwwRR RRw##wRR rrr##rrr .WwwwwW. ........ ........"),
	D(12, [["relic"], ["ice"]], [
		7e3,
		15e3,
		20500
	], ".o.oo.o. ........ 11....11 11....11 ........ ........ #......# #......#"),
	D(17, [["ice"], ["steam", 60]], [
		11e3,
		24500,
		33500
	], "........ ........ ..1111.. ..1111.. ee1111ee ...ee... ...ee... ...ee..."),
	D(12, [["lava"], ["rune"]], [
		6e3,
		13e3,
		18e3
	], "...##... ........ r......r r......r lll..lll r......r r......r rrr##rrr"),
	D(14, [["seal"], ["steam", 80]], [
		1e4,
		22500,
		33500
	], "........ ........ .SS..SS. ........ ........ .SE..ES. eeeeeeee ee....ee"),
	D(16, [
		["stone"],
		["fog"],
		["steam", 50]
	], [
		9e3,
		19500,
		26500
	], "#......# #......# ee....ee eeffffee aaaaaaaa ........ #ffffff# #ffffff#"),
	D(15, [["burn", 35], ["earth", 30]], [
		8500,
		18500,
		27e3
	], "........ ........ ........ #.pppp.# #.pppp.# ........ ........ ........"),
	D(18, [["shock", 30], ["water", 30]], [
		8500,
		18500,
		28500
	], "##....## #......# ...ww... ..wwww.. .ww..ww. w......w #......# ##....##"),
	D(14, [["relic"], ["fog"]], [
		5e3,
		11500,
		15500
	], ".o....o. ........ ..f##f.. ..ffff.. ..ffff.. ..f##f.. ........ ........"),
	D(16, [["rune"], ["steam", 60]], [
		11e3,
		24e3,
		32500
	], "........ ........ ..erre.. ..rrrr.. .rrrrrr. ..eeee.. ...ee... ...ee..."),
	D(14, [["lava"], ["fire", 80]], [
		9e3,
		2e4,
		27e3
	], "........ ........ ........ ........ ........ ........ ll....ll ........"),
	D(17, [["seal"], ["burn", 35]], [
		7500,
		16500,
		22e3
	], "........ ........ ..p##p.. ..ssss.. .pssssp. .pp##pp. ........ ........"),
	D(16, [
		["relic"],
		["seal"],
		["burn", 35]
	], [
		9e3,
		20500,
		27500
	], ".o.##.o. ........ .ss..ss. .pppppp. ........ .ssppss. ........ ...##..."),
	D(15, [["rune"], ["burn", 40]], [
		1e4,
		22e3,
		32500
	], "........ ........ .rrpprr. ..pppp.. .pppppp. .rr..rr. ........ ........"),
	D(18, [["ice"], ["shock", 35]], [
		7e3,
		15e3,
		22500
	], "........ ........ ...##... .1.11.1. 1w1ww1w1 .1w##w1. 1.1ww1.1 ...ww..."),
	D(12, [["relic"], ["stone"]], [
		5500,
		12500,
		16500
	], ".o.oo.o. ........ a......a #......# #......# a......a a......a a......a"),
	D(13, [["stone"], ["steam", 35]], [
		5e3,
		11500,
		16500
	], "........ ........ ..bbbb.. .Eb##bE. ..b##b.. ........ eeeeeeee ee....ee"),
	D(15, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		5e3,
		11500,
		16e3
	], "........ ........ ...bb... .ff##ff. .ba##ab. bffffffb ........ ........"),
	D(16, [["seal"], ["shock", 25]], [
		7e3,
		15500,
		23500
	], "##....## #......# ww....ww ws.ss.sw sws..sws ws....sw #w....w# ##....##"),
	D(17, [
		["ice"],
		["rune"],
		["shock", 30]
	], [
		9500,
		21500,
		28500
	], "........ ........ ..R22R.. ..2222.. .222222. ..RRRR.. wwwwwwww RRRwwRRR"),
	D(15, [["stone"], ["burn", 65]], [
		1e4,
		22500,
		31e3
	], "##....## ........ pp.aa.pp PpaaaapP .aaaaaa. ..pppp.. ...pp... ##....##"),
	D(16, [["rune"], ["shock", 45]], [
		1e4,
		22500,
		33500
	], "........ ........ WRR..RRW #.wwww.# #.wwww.# .RR..RR. ........ ........"),
	D(12, [["relic"], ["ice"]], [
		6500,
		14500,
		20500
	], ".o.oo.o. ........ ...11... ..1111.. .11..11. ........ #......# #......#"),
	D(18, [["ice"], ["steam", 60]], [
		11e3,
		24500,
		31500
	], "#......# #......# .ee22ee. ..2222.. .222222. .ee..ee. #......# #......#"),
	D(12, [["lava"], ["rune"]], [
		5e3,
		11e3,
		16500
	], "........ ........ ........ .RR##RR. ...##... llRRRRll ........ ........"),
	D(16, [["seal"], ["steam", 45]], [
		8e3,
		17500,
		24e3
	], "........ ........ .e.SS.e. #e.SS.e# #eeSSee# .e....e. .e....e. ........"),
	D(16, [
		["stone"],
		["fog"],
		["steam", 45]
	], [
		8500,
		18500,
		26e3
	], "........ ........ .affffa. #affffa# #affffa# ea.ee.ae ea.ee.ae ea.ee.ae"),
	D(16, [["burn", 40], ["earth", 35]], [
		9e3,
		2e4,
		3e4
	], "#......# #......# ........ ........ ........ pp....pp #p....p# #p....p#"),
	D(19, [["shock", 30], ["water", 30]], [
		9e3,
		19500,
		31e3
	], "##....## ........ ........ .w.ww.w. w.w..w.w .w.ww.w. ........ ##....##"),
	D(12, [["relic"], ["fog"]], [
		4500,
		10500,
		14500
	], ".o....o. ........ ........ ...##... ...##... ........ ........ ffffffff"),
	D(16, [["rune"], ["steam", 45]], [
		8e3,
		18e3,
		23e3
	], "........ ........ ee.RR.ee e..##..e eee##eee ...RR... ...RR... ...RR..."),
	D(16, [["lava"], ["fire", 75]], [
		8e3,
		18e3,
		25e3
	], "...##... ........ ll....ll ........ ........ ........ ........ ...##..."),
	D(17, [["seal"], ["burn", 40]], [
		8500,
		18500,
		30500
	], "#......# #......# ...ss... ..ssss.. .s....s. ........ #pppppp# #pppppp#"),
	D(16, [
		["relic"],
		["seal"],
		["burn", 40]
	], [
		1e4,
		22500,
		31e3
	], ".o.oo.o. ........ pss..ssp #......# #......# pss..ssp p......p p......p"),
	D(16, [["rune"], ["burn", 30]], [
		7e3,
		16e3,
		22500
	], "........ ........ ...##... ..RRRR.. ..RRRR.. ...##... ........ pppppppp"),
	D(19, [["ice"], ["shock", 30]], [
		7e3,
		15500,
		22500
	], "........ ........ .11##11. ..wwww.. ..wwww.. .11##11. ........ ........"),
	D(14, [["relic"], ["stone"]], [
		4500,
		10500,
		15e3
	], ".o....o. ........ ...##... ..aaaa.. .aaaaaa. ...##... ........ ........"),
	D(16, [["stone"], ["steam", 80]], [
		11500,
		25e3,
		33e3
	], "##....## ........ E......E ........ ........ ee....ee ee....ee ##aaaa##"),
	D(16, [
		["fog"],
		["stone"],
		["air", 65]
	], [
		8500,
		19e3,
		26e3
	], "........ ........ ........ #......# #bb..bb# .bb..bb. ffffffff ffffffff"),
	D(17, [["seal"], ["shock", 25]], [
		7500,
		17e3,
		26500
	], "...##... ........ ..wwww.. .ssssss. ..wwww.. .swwwws. ........ ...##..."),
	D(16, [
		["ice"],
		["rune"],
		["shock", 30]
	], [
		9e3,
		20500,
		3e4
	], "##....## #......# 1..ww..1 1rwrrwr1 1wrwwrw1 1r.rr.r1 #.r..r.# ##.rr.##"),
	D(15, [["stone"], ["burn", 70]], [
		10500,
		23500,
		33e3
	], "##....## #......# a.pppp.a a.pppp.a a.pppp.a P......P #......# ##....##"),
	D(15, [["rune"], ["shock", 65]], [
		11500,
		25e3,
		38e3
	], "........ ........ .wW..Ww. .w....w. .ww..ww. RRw..wRR RR....RR RR....RR"),
	D(13, [["relic"], ["ice"]], [
		7e3,
		15500,
		22500
	], "##.oo.## .o....o. 22....22 22....22 ........ ........ ........ ##....##"),
	D(15, [["ice"], ["steam", 35]], [
		6e3,
		13500,
		21e3
	], "........ ........ ...##... ........ ........ ee.##.ee ee....ee 11111111"),
	D(12, [["lava"], ["rune"]], [
		4500,
		9500,
		16500
	], "...##... ........ ........ .l.ll.l. ........ rr....rr rr....rr rr.##.rr"),
	D(16, [["seal"], ["steam", 45]], [
		6500,
		14500,
		2e4
	], "...##... ........ ........ .SSSSSS. eeeeeeee .ESSSSE. ........ ...##..."),
	D(14, [
		["stone"],
		["fog"],
		["steam", 35]
	], [
		7e3,
		15500,
		20500
	], "........ ........ ..e##e.. .aeaaea. a.aeea.a ffe##eff ff....ff ff....ff"),
	D(16, [["burn", 40], ["earth", 45]], [
		7500,
		17e3,
		23500
	], "........ ........ ........ .pp##pp. ...##... .pppppp. ........ ........"),
	D(19, [["shock", 25], ["water", 25]], [
		7e3,
		15500,
		22500
	], "........ ........ .ww..ww. ...##... ...##... .ww..ww. ........ ........"),
	D(13, [["relic"], ["fog"]], [
		7500,
		17e3,
		24e3
	], ".o.oo.o. ........ ........ ........ ........ ff....ff ff....ff ff....ff"),
	D(14, [["rune"], ["steam", 40]], [
		7e3,
		15e3,
		20500
	], "........ ........ e..##..e e..ee..e e..ee..e e..##..e rrrrrrrr rrrrrrrr"),
	D(15, [["lava"], ["fire", 55]], [
		6500,
		14e3,
		19e3
	], "........ ........ ........ .ll##ll. ...##... .l....l. ........ ........"),
	D(16, [["seal"], ["burn", 40]], [
		8e3,
		18e3,
		27e3
	], "##....## #......# ...ss... ..pssp.. .ppsspp. pp....pp #......# ##....##"),
	D(15, [
		["relic"],
		["seal"],
		["burn", 30]
	], [
		8e3,
		18e3,
		25500
	], "##.oo.## .o....o. ...pp... ..ssss.. ..ssss.. ...pp... ...pp... ##.pp.##"),
	D(14, [["rune"], ["burn", 35]], [
		8e3,
		17500,
		26500
	], "##....## #......# .rrpprr. ..pppp.. ..pppp.. .rrpprr. #......# ##....##"),
	D(13, [["ice"], ["shock", 25]], [
		7e3,
		15500,
		24e3
	], "........ ........ ........ #.wwww.# #.wwww.# ........ ........ 22222222"),
	D(12, [["relic"], ["stone"]], [
		5e3,
		11e3,
		14500
	], ".o....o. ........ ..a##a.. ..aaaa.. ..aaaa.. ...##... ........ ........"),
	D(13, [["stone"], ["steam", 60]], [
		7500,
		17e3,
		22500
	], "........ ........ .aaeeaa. ..E##E.. .ee##ee. eaa..aae e......e ........"),
	D(17, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		5500,
		12e3,
		16e3
	], "........ ........ ..b##b.. .fbffbf. f.fbbf.f .fb##bf. f......f ........"),
	D(24, [["seal"], ["shock", 35]], [
		12e3,
		27e3,
		37e3
	], "........ ........ wSSwwSSw wwwwwwww ........ .S....S. ........ ........"),
	D(18, [
		["ice"],
		["rune"],
		["shock", 35]
	], [
		11e3,
		24e3,
		35500
	], "#......# #......# 11.RR.11 11RRRR11 wRRRRRRw wwRRRRww #w.RR.w# #w....w#"),
	D(13, [["stone"], ["burn", 70]], [
		11e3,
		24e3,
		30500
	], "...##... ...##... b.PppP.b b..pp..b b..pp..b b..pp..b b..pp..b ...pp..."),
	D(16, [["rune"], ["shock", 45]], [
		7e3,
		16e3,
		22e3
	], "........ ........ W..##..W .rrrrrr. ..wwww.. wrr##rrw ww....ww w......w"),
	D(17, [["relic"], ["ice"]], [
		6500,
		14500,
		20500
	], ".o....o. ........ ...22... ..2##2.. .22##22. ..2222.. ...22... ........"),
	D(14, [["ice"], ["steam", 50]], [
		9500,
		21e3,
		28500
	], "##....## #......# ...ee... .2.22.2. 2.2ee2.2 .2.ee.2. #..ee..# ##1111##"),
	D(12, [["lava"], ["rune"]], [
		5e3,
		11e3,
		16e3
	], "........ ........ .r....r. .r....r. .r....r. ll....ll #l....l# #r....r#"),
	D(15, [["seal"], ["steam", 50]], [
		6500,
		14e3,
		2e4
	], "#......# #......# ........ .SSSSSS. .E....E. .S....S. #eeeeee# #eeeeee#"),
	D(16, [
		["stone"],
		["fog"],
		["steam", 45]
	], [
		9e3,
		20500,
		27500
	], "........ ........ bf....fb #f....f# #f....f# bf....fb bfeeeefb beeeeeeb"),
	D(15, [["burn", 35], ["earth", 35]], [
		6e3,
		13e3,
		18500
	], "........ ........ pp....pp pp.##.pp ...##... ........ ........ ........"),
	D(15, [["shock", 25], ["water", 35]], [
		7500,
		16500,
		25e3
	], "........ ........ ww....ww ww....ww ........ ........ ........ ........"),
	D(15, [["relic"], ["fog"]], [
		6500,
		14500,
		19e3
	], ".o.oo.o. ........ ...ff... ...##... ...##... ...ff... ...ff... ...ff..."),
	D(14, [["rune"], ["steam", 45]], [
		9e3,
		20500,
		28500
	], "........ ........ .RR..RR. .eeeeee. ........ .RReeRR. ........ ........"),
	D(15, [["lava"], ["fire", 45]], [
		5500,
		12e3,
		17500
	], "........ ........ ...##... .l.ll.l. l......l ...##... ........ ........"),
	D(16, [["seal"], ["burn", 40]], [
		7e3,
		15e3,
		22e3
	], "........ ........ .pp##pp. ...pp... ...pp... .p.##.p. ssssssss ...pp..."),
	D(15, [
		["relic"],
		["seal"],
		["burn", 35]
	], [
		8500,
		18500,
		26500
	], ".o....o. ........ ppp..ppp #S.SS.S# #.S..S.# .Sp..pS. ........ ........"),
	D(14, [["rune"], ["burn", 30]], [
		7500,
		17e3,
		26e3
	], "........ ........ .r....r. #rppppr# #rppppr# .r....r. .r....r. .r....r."),
	D(15, [["ice"], ["shock", 30]], [
		8e3,
		18e3,
		27e3
	], "........ ........ ........ ........ wwwwwwww 22....22 #2....2# #2....2#"),
	D(13, [["relic"], ["stone"]], [
		6e3,
		13e3,
		17500
	], ".o.oo.o. ........ ........ ..a##a.. ..a##a.. ........ ........ ........"),
	D(16, [["stone"], ["steam", 60]], [
		7500,
		17e3,
		23e3
	], "........ ........ eEa##aEe eeaaaaee eeaaaaee ..a##a.. ........ ........"),
	D(16, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		5e3,
		11500,
		15500
	], "........ ........ ...##... .bffffb. .ff..ff. fbb##bbf ........ ........"),
	D(22, [["seal"], ["shock", 30]], [
		10500,
		23e3,
		32500
	], "........ ........ .SS..SS. #wwwwww# #......# .SwwwwS. ........ ........"),
	D(15, [
		["ice"],
		["rune"],
		["shock", 35]
	], [
		9e3,
		2e4,
		3e4
	], "........ ........ .1.rr.1. #1rrrr1# #1rrrr1# .1rrrr1. w1wrrw1w w1wwww1w")
];
// src/core/daily.js
var pad = (n) => String(n).padStart(2, "0");
var dayKey = (d = /* @__PURE__ */ new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var utc = (key) => {
	const [y, m, d] = key.split("-").map(Number);
	return Date.UTC(y, m - 1, d);
};
var dayNumber = (key) => Math.round(utc(key) / 864e5);
var addDays = (key, n) => new Date(utc(key) + n * 864e5).toISOString().slice(0, 10);
var weekday = (key) => (dayNumber(key) + 3) % 7;
var weekKey = (key) => addDays(key, -weekday(key));
function seedOf(text) {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}
function dailyOf(key) {
	const n = dayNumber(key);
	return {
		lv: DAILY[((n + 3) % DAILY.length + DAILY.length) % DAILY.length],
		index: n,
		chapter: n % 12,
		seed: seedOf("magics " + key)
	};
}
var dailyBoard = (key) => {
	const { lv, seed } = dailyOf(key);
	return new Board(lv, mulberry(seed));
};
function replay(key, log) {
	const b = dailyBoard(key);
	if (!Array.isArray(log) || log.length > 160) return null;
	for (const m of log) {
		if (!Array.isArray(m) || m.length !== 2 || !m.every((i) => Number.isInteger(i) && i < b.cells.length) || m[0] < 0) return null;
		if (m[1] < 0) {
			const el = -1 - m[1];
			if (el > 3 || b.moves <= 0 || b.won() || !b.canCast(m[0], el)) return null;
			for (const _ of b.cast(m[0], el));
			continue;
		}
		if (b.moves <= 0 || b.won() || !b.movable(m[0]) || !b.movable(m[1]) || !b.validSwap(m[0], m[1])) return null;
		for (const _ of b.play(m[0], m[1]));
	}
	if (!b.won()) return {
		won: false,
		score: b.score
	};
	for (const _ of b.finale());
	return {
		won: true,
		score: b.score
	};
}
var emptyDaily = () => ({
	best: {},
	last: null,
	streak: 0,
	top: 0
});
var streakNow = (d, today) => d.last === today || d.last === addDays(today, -1) ? d.streak : 0;
function winDaily(d, today, score) {
	const first = !d.best[today], record = score > (d.best[today] || 0);
	d.best[today] = Math.max(d.best[today] || 0, score);
	d.top = Math.max(d.top || 0, score);
	for (const k of Object.keys(d.best)) if (k < addDays(today, -30)) delete d.best[k];
	if (!first) return {
		first,
		record,
		gifts: []
	};
	d.streak = streakNow(d, today) + 1;
	d.last = today;
	const all = [
		"hammer",
		"wind",
		"tide"
	], gifts = [all[dayNumber(today) % 3]];
	if (d.streak % 7 === 0) gifts.push(...all);
	else if (d.streak % 7 === 3) gifts.push(all[(dayNumber(today) + 1) % 3]);
	return {
		first,
		record,
		gifts
	};
}
var EVENTS = [
	{
		el: "fire",
		name: "Semana das Chamas"
	},
	{
		el: "water",
		name: "Semana das Marés"
	},
	{
		el: "earth",
		name: "Semana das Raízes"
	},
	{
		el: "air",
		name: "Semana dos Ventos"
	}
];
var STEPS = [
	[250, ["hammer"]],
	[700, ["wind"]],
	[1400, ["tide", "hammer"]],
	[2400, [
		"hammer",
		"wind",
		"tide"
	]]
];
var eventOf = (key) => EVENTS[(Math.floor((dayNumber(key) + 3) / 7) % 4 + 4) % 4];
var weekLeft = (key) => 7 - weekday(key);
function addWeek(w, key, n) {
	const id = weekKey(key);
	if (w.id !== id) {
		w.id = id;
		w.pts = 0;
		w.got = 0;
	}
	w.pts += n;
	const gifts = [];
	while (w.got < STEPS.length && w.pts >= STEPS[w.got][0]) gifts.push(...STEPS[w.got++][1]);
	return gifts;
}
export { EVENTS, STEPS, addDays, addWeek, dailyBoard, dailyOf, dayKey, dayNumber, emptyDaily, eventOf, replay, seedOf, streakNow, weekKey, weekLeft, weekday, winDaily };
