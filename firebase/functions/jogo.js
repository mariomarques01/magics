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
var STAR_EVERY = 4, STAR_TURNS = 4, STAR_GIFT = Math.ceil(22.5);
var RISE = .42;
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
var nextId = 1;
var dist = (x, y) => Math.sqrt(x * x + y * y);
var isElement = (p) => !!p && p.type <= 3;
var Board = class {
	constructor(level, rng = Math.random) {
		this.rng = rng;
		this.mix = level.mix ? [...level.mix].map(Number) : null;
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
			seal: 0,
			rune: 0,
			relic: 0
		};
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
				rune: 0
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
			} else if ("4567".includes(ch)) {
				c.blocker = "seal";
				c.hp = 1;
				c.el = ch - 4;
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
		for (const [x, y, s] of level.arm ?? []) {
			const c = this.cells[this.idx(x, y)];
			if (s === "p") c.piece = this.make(4);
			else c.piece.special = s;
		}
	}
	make(type, special = null) {
		return {
			id: nextId++,
			type,
			special
		};
	}
	randType() {
		const m = this.mix;
		return m ? m[Math.floor(this.rng() * m.length)] : Math.floor(this.rng() * 4);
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
				let t, k = 0;
				do
					t = this.randType();
				while (bad.has(t) && k++ < 60);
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
		return p.type === 4 || q.type === 4 || p.special === "x" || q.special === "x" || !!(p.special && q.special);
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
			popups: []
		};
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
			if (kind === "seal" && el !== c.el && el !== 4 && src !== "hammer" && src[0] !== "x") return;
			c.hp = Math.max(0, c.hp - (WEAKNESS[kind] === el ? 2 : 1));
			if (kind === "lava") this.lavaHit = true;
			if (!c.hp) {
				c.blocker = null;
				this.count[kind]++;
				shielded.add(i);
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
			const i = this.target(q.el, aimed);
			if (i < 0) return false;
			aimed.add(i);
			[q.fly.tx, q.fly.ty] = this.xy(i);
			q.i = i;
			const c = q.fly.carry;
			if (c === "b") bomb(i, 1, q.t, q.el);
			else if (c) line(i, c, q.t, q.el);
			return true;
		};
		const supreme = (i, t, el, other = -1) => {
			const [x, y] = this.xy(i), t0 = t + RISE, src = `x${i}@${t}`, f = {
				kind: "supreme",
				x,
				y,
				t,
				el,
				rise: RISE,
				targets: []
			};
			ev.fx.push(f);
			const all = (each) => this.cells.forEach((c, j) => {
				if (!c.void) {
					const [cx, cy] = this.xy(j);
					each(j, cx - x, cy - y, c);
				}
			});
			if (el === 0) {
				all((j, dx, dy) => {
					if (Math.max(Math.abs(dx), Math.abs(dy)) <= 2) push(j, t0 + .05 * dist(dx, dy), el, src);
				});
				for (let k = 0; k < 2; k++) {
					const at = t0 + .55 + k * .16, m = {
						kind: "meteor",
						x,
						y,
						t: at - .4,
						el,
						carry: "b",
						dur: .4,
						tx: x,
						ty: y
					};
					ev.fx.push(m);
					queue.push({
						i,
						t: at,
						el,
						src: src + k,
						fly: m
					});
				}
			} else if (el === 1) all((j, dx, dy) => {
				if (Math.abs(dy) <= 1 || !dx) push(j, t0 + .05 * (Math.abs(dy) <= 1 ? Math.abs(dx) : Math.abs(dy)), el, src);
			});
			else if (el === 2) all((j, dx, dy, c) => {
				if (c.blocker || (dx + dy) % 2 === 0) push(j, t0 + .075 * dist(dx, dy), el, src);
			});
			else {
				const n = [
					0,
					0,
					0,
					0
				];
				for (const c of this.cells) if (isElement(c.piece) && c.piece.type !== el) n[c.piece.type]++;
				const o = other >= 0 && other <= 3 && other !== el ? other : n.indexOf(Math.max(...n)), hit = [];
				all((j, dx, dy, c) => {
					if (c.fog || c.piece?.type === el || c.piece?.type === o) hit.push([dist(dx, dy), j]);
				});
				hit.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, j], k) => {
					f.targets.push(j);
					push(j, t0 + k * .022, el, src);
				});
			}
		};
		const trigger = (i, p, t) => {
			if (p.special === "x") return supreme(i, t, p.type);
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
			const nova = (t, src) => {
				ev.fx.push({
					kind: "nova",
					x: bx,
					y: by,
					t
				});
				this.cells.forEach((_, i) => {
					const [x, y] = this.xy(i);
					push(i, t + .45 + .07 * dist(x - bx, y - by), 4, src);
				});
			};
			remove(a, 0, p.type);
			remove(b, 0, q.type);
			if (p.special === "x" || q.special === "x") {
				const [m, o] = q.special === "x" ? [q, p] : [p, q];
				ev.combo = null;
				supreme(b, 0, m.type, o.type);
				if (o.special === "x") {
					supreme(b, .25, o.type, m.type);
					nova(1, "nova");
				} else if (o.type === 4) nova(.8, "nova");
				else if (o.special) trigger(b, o, .52);
			} else if (p.type === 4 && q.type === 4) nova(0, "nova");
			else if (p.type === 4 || q.type === 4) {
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
			if (cells.length >= 6) special = "x";
			else if (Math.max(g.h, g.v) >= 5) special = "p";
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
	target(el, taken) {
		const need = new Set(this.goals.filter((g) => this.goalLeft(g) > 0).map((g) => g.k));
		let best = -1, top = -1;
		this.cells.forEach((c, i) => {
			if (c.void || taken.has(i) || c.piece?.type === 5 || !c.blocker && !c.piece) return;
			if (c.blocker === "seal" && c.el !== el) return;
			const kind = c.blocker ?? (c.fog ? "fog" : null);
			let v = this.rng();
			if (kind) v += (need.has(kind) ? 10 : 3) + (WEAKNESS[kind] === el ? 1 : 0);
			if (!kind && c.rune) v += need.has("rune") ? 10 : 0;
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
			const m = this.mix ?? [
				0,
				1,
				2,
				3
			], at = m.indexOf(s);
			for (let k = 0; k < m.length && this.lineThrough(i); k++) p.type = m[(at + k) % m.length];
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
		yield {
			k: "swap",
			a,
			b,
			ok: true
		};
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
		if (c.void || c.piece?.type === 5) return false;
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
// src/core/levelkit.js
var TIGHT = +(globalThis.process?.env?.TIGHT ?? .9);
var tight = (moves) => Math.round(moves * TIGHT);
// src/core/dailies.js
var D = (moves, goals, stars, map) => ({
	moves: tight(moves),
	goals,
	stars,
	map: map.split(" "),
	power: true,
	radiant: true
});
var DAILY = [
	D(18, [
		["stone"],
		["fire", 45],
		["earth", 40]
	], [
		4500,
		10500,
		15500
	], "##....## ........ ...aa... ...aa... ...aa... ...aa... ...aa... ##.aa.##"),
	D(15, [
		["ice"],
		["air", 25],
		["water", 35]
	], [
		4e3,
		8500,
		13e3
	], "##....## #......# ........ ........ .11..11. .11..11. #......# ##....##"),
	D(17, [["relic"], ["fog"]], [
		4500,
		9500,
		13e3
	], ".o....o. ........ ........ ...##... .ff##ff. .ff..ff. ........ ........"),
	D(17, [["rune"], ["water", 45]], [
		5500,
		12e3,
		16500
	], "........ ........ ........ ........ ........ RR....RR #R....R# #R....R#"),
	D(23, [["lava"], ["fire", 45]], [
		4500,
		10500,
		14500
	], "........ ........ ...ll... ..l##l.. ...##... ........ ........ ........"),
	D(16, [["stone"], ["fire", 40]], [
		4e3,
		9e3,
		14e3
	], "........ ........ .b....b. #b....b# #b....b# ........ ........ ........"),
	D(17, [
		["relic"],
		["stone"],
		["fire", 40]
	], [
		5e3,
		11e3,
		15500
	], ".o.##.o. ...##... ...aa... ..aaaa.. ........ ........ ........ ........"),
	D(15, [["rune"], ["fire", 45]], [
		5e3,
		11500,
		15500
	], "........ ........ ...rr... ...rr... ...rr... ...rr... ...rr... ...rr..."),
	D(15, [["ice"], ["air", 30]], [
		4e3,
		9e3,
		12500
	], "#......# #......# 2......2 2......2 2......2 2......2 #......# #......#"),
	D(21, [["relic"], ["stone"]], [
		6e3,
		13e3,
		17500
	], ".o.##.o. ...oo... ...bb... ..bbbb.. .bb..bb. ........ ........ ...##..."),
	D(20, [["stone"], ["water", 45]], [
		5e3,
		11e3,
		15500
	], "...##... ...##... ...bb... ...bb... ...bb... ...bb... ........ ........"),
	D(20, [
		["fog"],
		["stone"],
		["air", 45]
	], [
		6e3,
		13e3,
		18e3
	], "........ ........ bf....fb bf....fb bf....fb bf....fb #f....f# #f....f#"),
	D(14, [["stone"], ["air", 30]], [
		3500,
		8e3,
		12e3
	], "........ ........ ...bb... ..bbbb.. ........ ........ #......# #......#"),
	D(17, [
		["ice"],
		["rune"],
		["air", 30]
	], [
		5e3,
		11e3,
		16500
	], "...##... ........ ...11... ..R11R.. .RR11RR. RR.11.RR R..11..R ...##..."),
	D(25, [["stone"], ["fire", 45]], [
		5e3,
		11e3,
		14500
	], "........ ........ ...##... ...bb... ...bb... ...##... ...bb... ...bb..."),
	D(22, [["rune"], ["air", 45]], [
		4500,
		1e4,
		14e3
	], "........ ........ r..##..r r......r r......r r..##..r r......r r......r"),
	D(23, [["relic"], ["ice"]], [
		6500,
		14500,
		20500
	], "##.oo.## .o....o. ...22... ..2222.. .22..22. 2......2 ........ ##....##"),
	D(18, [["ice"], ["water", 45]], [
		4500,
		1e4,
		14500
	], "...##... ...##... 11....11 11....11 ........ ........ ........ ........"),
	D(21, [["lava"], ["rune"]], [
		7e3,
		15e3,
		2e4
	], "........ ........ ll....ll rr....rr ........ RR....RR RR....RR R......R"),
	D(19, [["stone"], ["water", 45]], [
		4500,
		10500,
		14500
	], "##....## #......# ..aaaa.. ..aaaa.. ..a..a.. ........ #......# ##....##"),
	D(19, [
		["stone"],
		["fog"],
		["water", 45]
	], [
		5500,
		12e3,
		17e3
	], "........ ........ ........ #aaaaaa# #......# fa....af ff....ff ff....ff"),
	D(16, [
		["stone"],
		["fire", 45],
		["earth", 40]
	], [
		5e3,
		11500,
		16500
	], "........ ........ ........ ........ aaaaaaaa ........ ........ ........"),
	D(14, [
		["ice"],
		["air", 25],
		["water", 30]
	], [
		3500,
		8e3,
		12500
	], "........ ........ ...11... #.1111.# #11..11# 1......1 ........ ........"),
	D(16, [["relic"], ["fog"]], [
		5e3,
		11e3,
		15500
	], ".o....o. ........ ...ff... #.ffff.# #ff..ff# f......f ........ ........"),
	D(20, [["rune"], ["water", 45]], [
		6e3,
		13500,
		19500
	], "........ ........ R......R R......R R......R R......R #......# #RRRRRR#"),
	D(19, [["lava"], ["fire", 45]], [
		4500,
		10500,
		14500
	], "##....## #......# l......l l......l l......l ........ #......# ##....##"),
	D(16, [["stone"], ["fire", 40]], [
		4500,
		9500,
		13e3
	], "#......# #......# ...aa... ...aa... ...aa... ...aa... #......# #......#"),
	D(21, [
		["relic"],
		["stone"],
		["fire", 45]
	], [
		6500,
		14e3,
		19500
	], ".o.##.o. ...oo... ........ .aaaaaa. ........ .a....a. ........ ...##..."),
	D(16, [["rune"], ["fire", 45]], [
		6e3,
		13e3,
		18500
	], "........ ........ ..RRRR.. ..RRRR.. ..RRRR.. ..RRRR.. #......# #......#"),
	D(16, [["ice"], ["air", 35]], [
		4500,
		9500,
		14e3
	], "##....## ........ ........ ........ ........ ........ 11111111 ##1111##"),
	D(17, [["relic"], ["stone"]], [
		5500,
		12e3,
		15e3
	], ".o.##.o. ...oo... ........ ........ aaaaaaaa ........ ........ ...##..."),
	D(18, [["stone"], ["water", 45]], [
		4500,
		10500,
		15e3
	], "........ ........ ..aaaa.. #.aaaa.# #......# ........ ........ ........"),
	D(22, [
		["fog"],
		["stone"],
		["air", 40]
	], [
		4500,
		1e4,
		14e3
	], "........ ........ ...##... ..ffff.. .ff..ff. ff.##.ff ........ aaaaaaaa"),
	D(15, [["stone"], ["air", 40]], [
		4500,
		9500,
		15e3
	], "........ ........ ..aaaa.. ..aaaa.. ........ ........ ........ ........"),
	D(21, [
		["ice"],
		["rune"],
		["air", 25]
	], [
		4500,
		9500,
		14e3
	], "........ ........ rrr..rrr r22##22r ..R##R.. .222222. ........ ........"),
	D(18, [["stone"], ["fire", 45]], [
		4500,
		10500,
		15e3
	], "##....## ........ .a....a. ........ ........ .aa..aa. ........ ##....##"),
	D(22, [["rune"], ["air", 45]], [
		4500,
		10500,
		15e3
	], "........ ........ .RR##RR. ........ ........ .RR##RR. ........ ........"),
	D(17, [["relic"], ["ice"]], [
		5500,
		12500,
		17e3
	], ".o.oo.o. ........ ...11... ..1111.. .11..11. ........ #......# #......#"),
	D(20, [["ice"], ["water", 40]], [
		4e3,
		9e3,
		12500
	], "........ ........ .22##22. ........ ........ .22##22. ........ ........"),
	D(20, [["lava"], ["rune"]], [
		7e3,
		15500,
		22e3
	], "##....## ........ ........ .R.RR.R. lll..lll .R.RR.R. R.R..R.R ##.RR.##"),
	D(16, [["stone"], ["water", 45]], [
		4500,
		10500,
		16e3
	], "........ ........ ........ ........ .bb..bb. .bb..bb. ........ ........"),
	D(21, [
		["stone"],
		["fog"],
		["water", 35]
	], [
		5e3,
		11e3,
		15e3
	], "...##... ........ .bffffb. .bffffb. .bffffb. .bffffb. .b....b. ...##..."),
	D(18, [
		["stone"],
		["fire", 45],
		["earth", 30]
	], [
		4500,
		1e4,
		13500
	], "##....## #......# a......a a......a a......a a......a #......# ##....##"),
	D(15, [
		["ice"],
		["air", 35],
		["water", 35]
	], [
		4500,
		9500,
		14e3
	], "........ ........ .1....1. .1....1. .1....1. .1....1. .1....1. .1....1."),
	D(16, [["relic"], ["fog"]], [
		4500,
		9500,
		14e3
	], ".o.##.o. ...##... ........ ........ .ff..ff. .ff..ff. ........ ........"),
	D(20, [["rune"], ["water", 40]], [
		4500,
		10500,
		15e3
	], "........ ........ ...##... .RRRRRR. ........ .RR##RR. ........ ........"),
	D(20, [["lava"], ["fire", 45]], [
		4500,
		1e4,
		14500
	], "........ ........ ........ #......# #llllll# ........ ........ ........"),
	D(18, [["stone"], ["fire", 45]], [
		5e3,
		11500,
		16e3
	], "#......# #......# .b....b. .b....b. .b....b. .b....b. #b....b# #......#"),
	D(17, [
		["relic"],
		["stone"],
		["fire", 40]
	], [
		5e3,
		11e3,
		15500
	], "##....## .o....o. ........ .a.aa.a. a......a ........ ........ ##....##"),
	D(15, [["rune"], ["fire", 45]], [
		5e3,
		11e3,
		16e3
	], "........ ........ ........ ........ .rr..rr. .rr..rr. ........ ........"),
	D(18, [["ice"], ["air", 35]], [
		5e3,
		11e3,
		15500
	], "........ ........ 2......2 2......2 2......2 2......2 2......2 2......2"),
	D(18, [["relic"], ["stone"]], [
		5500,
		12500,
		16500
	], ".o.##.o. ...oo... ........ ........ .aa..aa. .aa..aa. ........ ...##..."),
	D(18, [["stone"], ["water", 45]], [
		5e3,
		11e3,
		15e3
	], "##....## #......# .bb..bb. ........ ........ .bb..bb. #......# ##....##"),
	D(22, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		4500,
		9500,
		14e3
	], "........ ........ ...aa... ..a##a.. .aa##aa. ffa..aff ff....ff f......f"),
	D(13, [["stone"], ["air", 40]], [
		4500,
		9500,
		16e3
	], "........ ........ .aa..aa. ........ ........ .aa..aa. ........ ........"),
	D(16, [
		["ice"],
		["rune"],
		["air", 30]
	], [
		4500,
		9500,
		14e3
	], "##....## ........ r......r r222222r r......r r222222r r......r ##....##"),
	D(18, [["stone"], ["fire", 45]], [
		4500,
		10500,
		16500
	], "##....## ........ ........ ........ bbbbbbbb ........ ........ ##....##"),
	D(21, [["rune"], ["air", 45]], [
		5e3,
		11e3,
		15500
	], "........ ........ RR....RR RR.##.RR rrr##rrr ........ ........ ........"),
	D(19, [["relic"], ["ice"]], [
		6e3,
		13e3,
		17500
	], ".o.oo.o. ........ 11....11 11....11 ........ ........ #......# #......#"),
	D(18, [["ice"], ["water", 45]], [
		5e3,
		11e3,
		17e3
	], "........ ........ ..1111.. ..1111.. ..1111.. ........ ........ ........"),
	D(20, [["lava"], ["rune"]], [
		5500,
		12e3,
		16e3
	], "...##... ........ r......r r......r lll..lll r......r r......r rrr##rrr"),
	D(16, [["stone"], ["water", 45]], [
		4500,
		1e4,
		15e3
	], "........ ........ .bb..bb. ........ ........ .b....b. ........ ........"),
	D(19, [
		["stone"],
		["fog"],
		["water", 45]
	], [
		6e3,
		13e3,
		18e3
	], "#......# #......# ........ ..ffff.. aaaaaaaa ........ #ffffff# #ffffff#"),
	D(15, [
		["stone"],
		["fire", 35],
		["earth", 30]
	], [
		4e3,
		8500,
		13500
	], "........ ........ ........ #.aaaa.# #.aaaa.# ........ ........ ........"),
	D(15, [
		["ice"],
		["air", 30],
		["water", 30]
	], [
		4e3,
		9e3,
		13e3
	], "##....## #......# ...11... ..1111.. .11..11. 1......1 #......# ##....##"),
	D(20, [["relic"], ["fog"]], [
		5e3,
		11e3,
		14500
	], ".o....o. ........ ..f##f.. ..ffff.. ..ffff.. ..f##f.. ........ ........"),
	D(14, [["rune"], ["water", 45]], [
		4500,
		1e4,
		14500
	], "........ ........ ...rr... ..rrrr.. .rrrrrr. ........ ........ ........"),
	D(16, [["lava"], ["fire", 45]], [
		5e3,
		11500,
		17e3
	], "........ ........ ........ ........ ........ ........ ll....ll ........"),
	D(18, [["stone"], ["fire", 35]], [
		3500,
		7500,
		10500
	], "........ ........ ...##... ..aaaa.. ..aaaa.. ...##... ........ ........"),
	D(17, [
		["relic"],
		["stone"],
		["fire", 35]
	], [
		5e3,
		11e3,
		15500
	], ".o.##.o. ........ .aa..aa. ........ ........ .aa..aa. ........ ...##..."),
	D(16, [["rune"], ["fire", 45]], [
		5e3,
		11e3,
		17500
	], "........ ........ .rr..rr. ........ ........ .rr..rr. ........ ........"),
	D(20, [["ice"], ["air", 35]], [
		3500,
		8e3,
		11500
	], "........ ........ ...##... .1.11.1. 1.1..1.1 .1.##.1. 1.1..1.1 ........"),
	D(16, [["relic"], ["stone"]], [
		5500,
		12e3,
		16e3
	], ".o.oo.o. ........ a......a #......# #......# a......a a......a a......a"),
	D(19, [["stone"], ["water", 35]], [
		4e3,
		8500,
		12500
	], "........ ........ ..bbbb.. ..b##b.. ..b##b.. ........ ........ ........"),
	D(21, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		4500,
		9500,
		14e3
	], "........ ........ ...bb... .ff##ff. .ba##ab. bffffffb ........ ........"),
	D(15, [["stone"], ["air", 35]], [
		4e3,
		8500,
		13500
	], "##....## #......# ........ .a.aa.a. a.a..a.a .a....a. #......# ##....##"),
	D(21, [
		["ice"],
		["rune"],
		["air", 30]
	], [
		6500,
		14500,
		2e4
	], "........ ........ ..R22R.. ..2222.. .222222. ..RRRR.. ........ RRR..RRR"),
	D(18, [["stone"], ["fire", 45]], [
		5e3,
		11e3,
		15500
	], "##....## ........ ...aa... ..aaaa.. .aaaaaa. ........ ........ ##....##"),
	D(18, [["rune"], ["air", 45]], [
		5e3,
		11e3,
		15500
	], "........ ........ .RR..RR. #......# #......# .RR..RR. ........ ........"),
	D(18, [["relic"], ["ice"]], [
		5500,
		12e3,
		17e3
	], ".o.oo.o. ........ ...11... #.1111.# #11..11# ........ #......# #......#"),
	D(21, [["ice"], ["water", 45]], [
		5e3,
		11500,
		16500
	], "#......# #......# ...22... ..2222.. .222222. ........ #......# #......#"),
	D(19, [["lava"], ["rune"]], [
		5e3,
		11e3,
		14500
	], "........ ........ ........ .RR##RR. ...##... llRRRRll ........ ........"),
	D(18, [["stone"], ["water", 45]], [
		4500,
		1e4,
		15500
	], "........ ........ ...bb... #..bb..# #..bb..# ........ ........ ........"),
	D(20, [
		["stone"],
		["fog"],
		["water", 45]
	], [
		5500,
		12500,
		18e3
	], "........ ........ .affffa. #affffa# #affffa# .a....a. .a....a. .a....a."),
	D(16, [
		["stone"],
		["fire", 40],
		["earth", 35]
	], [
		4500,
		1e4,
		14500
	], "#......# #......# ........ ........ ........ aa....aa #a....a# #a....a#"),
	D(15, [
		["ice"],
		["air", 35],
		["water", 35]
	], [
		4500,
		1e4,
		13500
	], "##....## ........ ........ .1.11.1. 1.1..1.1 .1.11.1. ........ ##....##"),
	D(17, [["relic"], ["fog"]], [
		4500,
		1e4,
		13500
	], ".o....o. ........ ........ ...##... ...##... ........ ........ ffffffff"),
	D(20, [["rune"], ["water", 45]], [
		4500,
		10500,
		14e3
	], "........ ........ ...RR... ...##... ...##... ...RR... ...RR... ...RR..."),
	D(19, [["lava"], ["fire", 45]], [
		5e3,
		11e3,
		15e3
	], "...##... ........ ll....ll ........ ........ ........ ........ ...##..."),
	D(16, [["stone"], ["fire", 40]], [
		4e3,
		8500,
		13500
	], "#......# #......# ...aa... ..aaaa.. .a....a. ........ #......# #......#"),
	D(19, [
		["relic"],
		["stone"],
		["fire", 40]
	], [
		6500,
		14500,
		18500
	], ".o.oo.o. ........ .aa..aa. #......# #......# .aa..aa. ........ ........"),
	D(16, [["rune"], ["fire", 30]], [
		4e3,
		8500,
		12500
	], "........ ........ ...##... ..RRRR.. ..RRRR.. ...##... ........ ........"),
	D(15, [["ice"], ["air", 30]], [
		3e3,
		7e3,
		1e4
	], "........ ........ .11##11. ........ ........ .11##11. ........ ........"),
	D(18, [["relic"], ["stone"]], [
		4e3,
		9e3,
		14e3
	], ".o....o. ........ ...##... ..aaaa.. .aaaaaa. ...##... ........ ........"),
	D(16, [["stone"], ["water", 45]], [
		4500,
		1e4,
		14500
	], "##....## ........ ........ ........ ........ ........ ........ ##aaaa##"),
	D(21, [
		["fog"],
		["stone"],
		["air", 45]
	], [
		6e3,
		13500,
		18e3
	], "........ ........ ........ #......# #bb..bb# .bb..bb. ffffffff ffffffff"),
	D(16, [["stone"], ["air", 40]], [
		4e3,
		9e3,
		14500
	], "...##... ........ ........ .aaaaaa. ........ .a....a. ........ ...##..."),
	D(14, [
		["ice"],
		["rune"],
		["air", 30]
	], [
		4e3,
		9e3,
		13e3
	], "##....## #......# 1......1 1r.rr.r1 1.r..r.1 1r.rr.r1 #.r..r.# ##.rr.##"),
	D(18, [["stone"], ["fire", 45]], [
		4500,
		10500,
		14500
	], "##....## #......# a......a a......a a......a ........ #......# ##....##"),
	D(18, [["rune"], ["air", 45]], [
		5500,
		12500,
		18500
	], "........ ........ ........ ........ ........ RR....RR RR....RR RR....RR"),
	D(20, [["relic"], ["ice"]], [
		6500,
		14500,
		19e3
	], "##.oo.## .o....o. 22....22 22....22 ........ ........ ........ ##....##"),
	D(19, [["ice"], ["water", 35]], [
		4e3,
		8500,
		12e3
	], "........ ........ ...##... ........ ........ ...##... ........ 11111111"),
	D(14, [["lava"], ["rune"]], [
		4e3,
		8500,
		13e3
	], "...##... ........ ........ .l.ll.l. ........ rr....rr rr....rr rr.##.rr"),
	D(19, [["stone"], ["water", 45]], [
		4500,
		10500,
		15500
	], "...##... ........ ........ .bbbbbb. ........ ..bbbb.. ........ ...##..."),
	D(21, [
		["stone"],
		["fog"],
		["water", 35]
	], [
		4500,
		10500,
		14500
	], "........ ........ ...##... .a.aa.a. a.a..a.a ff.##.ff ff....ff ff....ff"),
	D(22, [
		["stone"],
		["fire", 40],
		["earth", 45]
	], [
		4500,
		10500,
		15e3
	], "........ ........ ........ .aa##aa. ...##... .aaaaaa. ........ ........"),
	D(16, [
		["ice"],
		["air", 25],
		["water", 25]
	], [
		3e3,
		7e3,
		11500
	], "........ ........ .11..11. ...##... ...##... .11..11. ........ ........"),
	D(21, [["relic"], ["fog"]], [
		7e3,
		16e3,
		20500
	], ".o.oo.o. ........ ........ ........ ........ ff....ff ff....ff ff....ff"),
	D(19, [["rune"], ["water", 40]], [
		4500,
		10500,
		14e3
	], "........ ........ ...##... ........ ........ ...##... rrrrrrrr rrrrrrrr"),
	D(24, [["lava"], ["fire", 45]], [
		5e3,
		11e3,
		15e3
	], "........ ........ ........ .ll##ll. ...##... .l....l. ........ ........"),
	D(16, [["stone"], ["fire", 40]], [
		4e3,
		9e3,
		13e3
	], "##....## #......# ...aa... ...aa... ...aa... ........ #......# ##....##"),
	D(18, [
		["relic"],
		["stone"],
		["fire", 30]
	], [
		5500,
		12500,
		17500
	], "##.oo.## .o....o. ........ ..aaaa.. ..aaaa.. ........ ........ ##....##"),
	D(16, [["rune"], ["fire", 40]], [
		4e3,
		9e3,
		13e3
	], "##....## #......# .rr..rr. ........ ........ .rr..rr. #......# ##....##"),
	D(15, [["ice"], ["air", 25]], [
		4500,
		9500,
		13500
	], "........ ........ ........ #......# #......# ........ ........ 22222222"),
	D(18, [["relic"], ["stone"]], [
		4e3,
		9e3,
		12500
	], ".o....o. ........ ..a##a.. ..aaaa.. ..aaaa.. ...##... ........ ........"),
	D(20, [["stone"], ["water", 45]], [
		4500,
		9500,
		13500
	], "........ ........ .aa..aa. ...##... ...##... .aa..aa. ........ ........"),
	D(23, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		4500,
		1e4,
		14e3
	], "........ ........ ..b##b.. .fbffbf. f.fbbf.f .fb##bf. f......f ........"),
	D(17, [["stone"], ["air", 50]], [
		5e3,
		11e3,
		16500
	], "#......# ........ .bb..bb. ........ ........ .b....b. ........ #......#"),
	D(15, [
		["ice"],
		["rune"],
		["air", 35]
	], [
		5500,
		12500,
		16500
	], "#......# #......# 11.RR.11 11RRRR11 .RRRRRR. ..RRRR.. #..RR..# #......#"),
	D(18, [["stone"], ["fire", 45]], [
		4500,
		1e4,
		14500
	], "...##... ...##... b......b b......b b......b b......b b......b ........"),
	D(21, [["rune"], ["air", 45]], [
		4500,
		1e4,
		15e3
	], "........ ........ ...##... .rrrrrr. ........ .rr##rr. ........ ........"),
	D(27, [["relic"], ["ice"]], [
		6e3,
		13500,
		17500
	], ".o....o. ........ ...22... ..2##2.. .22##22. ..2222.. ...22... ........"),
	D(19, [["ice"], ["water", 45]], [
		5e3,
		11e3,
		14500
	], "##....## #......# ........ .2.22.2. 2.2..2.2 .2....2. #......# ##1111##"),
	D(16, [["lava"], ["rune"]], [
		5e3,
		11e3,
		15500
	], "........ ........ .r....r. .r....r. .r....r. ll....ll #l....l# #r....r#"),
	D(19, [["stone"], ["water", 45]], [
		5e3,
		11e3,
		16e3
	], "#......# #......# ........ .bbbbbb. ........ .b....b. #......# #......#"),
	D(20, [
		["stone"],
		["fog"],
		["water", 45]
	], [
		6e3,
		13500,
		18500
	], "........ ........ bf....fb #f....f# #f....f# bf....fb bf....fb b......b"),
	D(20, [
		["stone"],
		["fire", 35],
		["earth", 35]
	], [
		4e3,
		9e3,
		14e3
	], "........ ........ aa....aa aa.##.aa ...##... ........ ........ ........"),
	D(16, [
		["ice"],
		["air", 30],
		["water", 40]
	], [
		4500,
		10500,
		14500
	], "........ ........ 11....11 11....11 ........ ........ ........ ........"),
	D(20, [["relic"], ["fog"]], [
		5500,
		12500,
		16e3
	], ".o.oo.o. ........ ...ff... ...##... ...##... ...ff... ...ff... ...ff..."),
	D(16, [["rune"], ["water", 45]], [
		5500,
		12e3,
		19e3
	], "........ ........ .RR..RR. ........ ........ .RR..RR. ........ ........"),
	D(24, [["lava"], ["fire", 45]], [
		4500,
		10500,
		15500
	], "........ ........ ...##... .l.ll.l. l......l ...##... ........ ........"),
	D(20, [["stone"], ["fire", 40]], [
		4e3,
		9e3,
		12500
	], "........ ........ ...##... ........ ........ ...##... aaaaaaaa ........"),
	D(17, [
		["relic"],
		["stone"],
		["fire", 35]
	], [
		5e3,
		11500,
		16500
	], ".o....o. ........ ........ #b.bb.b# #.b..b.# .b....b. ........ ........"),
	D(15, [["rune"], ["fire", 35]], [
		4e3,
		9e3,
		14e3
	], "........ ........ .r....r. #r....r# #r....r# .r....r. .r....r. .r....r."),
	D(15, [["ice"], ["air", 35]], [
		4e3,
		9e3,
		14500
	], "........ ........ ........ ........ ........ 22....22 #2....2# #2....2#"),
	D(16, [["relic"], ["stone"]], [
		5e3,
		11e3,
		14500
	], ".o.oo.o. ........ ........ ..a##a.. ..a##a.. ........ ........ ........"),
	D(22, [["stone"], ["water", 45]], [
		4500,
		9500,
		14e3
	], "........ ........ ..a##a.. ..aaaa.. ..aaaa.. ..a##a.. ........ ........"),
	D(22, [
		["fog"],
		["stone"],
		["air", 35]
	], [
		4500,
		9500,
		13500
	], "........ ........ ...##... .bffffb. .ff..ff. fbb##bbf ........ ........"),
	D(16, [["stone"], ["air", 40]], [
		4500,
		9500,
		15e3
	], "........ ........ .bb..bb. #......# #......# .b....b. ........ ........"),
	D(16, [
		["ice"],
		["rune"],
		["air", 40]
	], [
		4500,
		10500,
		16500
	], "........ ........ .1.rr.1. #1rrrr1# #1rrrr1# .1rrrr1. .1.rr.1. .1....1.")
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
