/**
 * Elemente der Eingabezeile (Phase 1: einzeilig, CLASSIC-ähnlich).
 *
 * Ein Token ist die kleinste Einheit, über die der Cursor springt und die
 * `[delete]` entfernt. Phase 2 ergänzt verschachtelte FORMULAPR-Vorlagen.
 */

export const VARIABLE_NAMES = ['x', 'y', 'z', 't', 'a', 'b', 'c', 'd'] as const;
export type VariableName = (typeof VARIABLE_NAMES)[number];

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

/**
 * Funktionen mit vorangestellter Klammer (Rangstufe 2). Anzeige wie im Handbuch:
 * „sin⁻¹(“ mit hochgestelltem ⁻¹ (Handbuch-Abbildung „tan⁻¹(1)“), NUM-Menü „round(“ usw.
 * `logBase`, `exp`, `pow10`, `abs`, `sum`, `prod` sind im FORMULAPR-Modus Vorlagen;
 * diese Tokens gelten für den CLASSIC-Modus (Handbuch: „logBASE(Wert,Basis)“).
 */
export const FUNCTION_TEXT = {
  sin: 'sin(',
  cos: 'cos(',
  tan: 'tan(',
  asin: 'sin⁻¹(',
  acos: 'cos⁻¹(',
  atan: 'tan⁻¹(',
  sinh: 'sinh(',
  cosh: 'cosh(',
  tanh: 'tanh(',
  asinh: 'sinh⁻¹(',
  acosh: 'cosh⁻¹(',
  atanh: 'tanh⁻¹(',
  ln: 'ln(',
  log: 'log(',
  logBase: 'logBASE(',
  // Gerät (Sitzung C): „e^(“. UNVERIFIED: OQ-42 – Schreibweise von 10^, abs, sum, prod im CLASSIC-Modus.
  exp: 'e^(',
  pow10: '10^(',
  abs: 'abs(',
  round: 'round(',
  iPart: 'iPart(',
  fPart: 'fPart(',
  int: 'int(',
  mod: 'mod(',
  randint: 'randint(',
  conj: 'conj(',
  real: 'real(',
  imag: 'imag(',
  sum: 'sum(',
  prod: 'prod(',
} as const;

export type FunctionName = keyof typeof FUNCTION_TEXT;

/** Listen des Dateneditors (src/core/lists.ts). */
export const LIST_NAMES = ['L1', 'L2', 'L3'] as const;
export type ListName = (typeof LIST_NAMES)[number];

/** Ergebnisvariablen der Statistik (src/core/stats.ts). */
export type StatVarName = 'n' | 'Σx' | 'Σx²' | 'Σy' | 'Σy²' | 'Σxy';

/**
 * Physikalische Konstanten (SPEC 4.13). Werte und Menütexte in src/core/constants.ts.
 */
export const CONSTANT_IDS = [
  'c', 'g', 'h', 'NA', 'R', 'me', 'mp', 'mn', 'mmu', 'G',
  'F', 'a0', 're', 'k', 'e', 'u', 'atm', 'eps0', 'mu0', 'Cc',
] as const;
export type ConstantId = (typeof CONSTANT_IDS)[number];

/** Zeichen der Konstanten; `sub:` = tiefgestellt in kleiner Schrift. */
export const CONSTANT_SYMBOLS: Readonly<Record<ConstantId, readonly string[]>> = {
  c: ['c'],
  g: ['g'],
  h: ['h'],
  NA: ['N', 'sub:A'],
  R: ['R'],
  me: ['m', 'sub:e'],
  mp: ['m', 'sub:p'],
  mn: ['m', 'sub:n'],
  mmu: ['m', 'sub:μ'],
  G: ['G'],
  F: ['F'],
  a0: ['a', 'sub:0'],
  re: ['r', 'sub:e'],
  k: ['k'],
  e: ['e'],
  u: ['u'],
  atm: ['a', 't', 'm'],
  eps0: ['ε', 'sub:0'],
  mu0: ['μ', 'sub:0'],
  Cc: ['C', 'sub:c'],
};
export type BinaryOperator = '+' | '-' | '*' | '/';

export type Token =
  | { readonly kind: 'digit'; readonly digit: Digit }
  | { readonly kind: 'dot' }
  /** `EE`: Zehnerexponent einer Zahl, Anzeige „ᴇ“. */
  | { readonly kind: 'ee' }
  | { readonly kind: 'op'; readonly op: BinaryOperator }
  /** Vorzeichen `(−)`, Anzeige als hochgestelltes Minus „⁻“. */
  | { readonly kind: 'neg' }
  | { readonly kind: 'lparen' }
  | { readonly kind: 'rparen' }
  | { readonly kind: 'ans' }
  | { readonly kind: 'var'; readonly name: VariableName }
  /** `sto→`, Anzeige „→“. */
  | { readonly kind: 'store' }
  /** `x²` (Funktion hinter dem Argument). */
  | { readonly kind: 'square' }
  /** CLASSIC: Potenz `^`. */
  | { readonly kind: 'caret' }
  /** CLASSIC: Bruchstrich in der Zeile, dick dargestellt (Handbuch). */
  | { readonly kind: 'fracbar' }
  /** CLASSIC: Quadratwurzel `√(`. */
  | { readonly kind: 'sqrtfn' }
  /** CLASSIC: n-te Wurzel `ˣ√(`, Wurzelexponent steht davor. */
  | { readonly kind: 'rootfn' }
  /** CLASSIC: Kehrwert `⁻¹`. */
  | { readonly kind: 'recip' }
  /** Umwandlung Bruch ↔ Dezimal `▸f◂▸d` (Handbuch-Abbildung). */
  | { readonly kind: 'fd' }
  /** Nur Anzeige im Verlauf: Ergebnis wurde mit `◄►≈` umgeschaltet (Handbuch-Abbildung „2π◂▸“). */
  | { readonly kind: 'togglemark' }
  /** Funktion mit Klammer, z. B. „sin(“. */
  | { readonly kind: 'fn'; readonly fn: FunctionName }
  /** `[2nd][,]`: trennt Argumente. */
  | { readonly kind: 'comma' }
  /** Fakultät `!` (Funktion hinter dem Argument). */
  | { readonly kind: 'factorial' }
  /** Kombinationen `nCr` (Handbuch-Abbildung „52 nCr 5“). */
  | { readonly kind: 'ncr' }
  /** Kreiszahl π. */
  | { readonly kind: 'pi' }
  /** Eulersche Zahl e. */
  | { readonly kind: 'euler' }
  /** Imaginäre Einheit i. */
  | { readonly kind: 'imag' }
  /** Zufallszahl `rand` (auch als Ziel von sto→: Startwert). */
  | { readonly kind: 'rand' }
  /** Physikalische Konstante. */
  | { readonly kind: 'const'; readonly id: ConstantId }
  /** Liste L1–L3 in einer Listenformel. */
  | { readonly kind: 'list'; readonly name: ListName }
  /** Ergebnisvariable der Statistik (StatVars, z. B. „Σx“). */
  | { readonly kind: 'statvar'; readonly name: StatVarName }
  /** Funktion der Funktionstabelle mit Klammer: „f(“ bzw. „g(“. */
  | { readonly kind: 'userfn'; readonly fn: 'f' | 'g' };

/** Glyphen-Kennungen für die Anzeige (siehe src/lcd/fonts.ts). */
export const GLYPH = {
  minus: '−',
  /** Handbuch-Abbildungen: × erscheint in der Anzeige als „*“. */
  times: '*',
  /** Handbuch-Abbildungen: ÷ erscheint in der Anzeige als „/“. */
  divide: '/',
  negative: '⁻',
  exponent: 'ᴇ',
  store: '→',
  /** Dicker Bruchstrich (CLASSIC). */
  fracbar: '\u2044',
} as const;

const OPERATOR_GLYPHS: Readonly<Record<BinaryOperator, string>> = {
  '+': '+',
  '-': GLYPH.minus,
  '*': GLYPH.times,
  '/': GLYPH.divide,
};

/** Glyphe „◂▸“ hinter einem umgeschalteten Ergebnis. */
export const TOGGLE_MARK = '\u25C2\u25B8';

/** Textform einer Glyphen-Kennung („var:x“ → „x“, „sub:A“ → „A“). */
export function glyphText(glyph: string): string {
  return glyph.startsWith('var:') || glyph.startsWith('sub:') ? glyph.slice(4) : glyph;
}

/** Kennung der Variablen-Glyphe (kursiv dargestellt wie am Gerät). */
export function variableGlyph(name: VariableName): string {
  return `var:${name}`;
}

/** Anzeige eines Tokens als Folge von Glyphen-Kennungen (eine pro Zeichenzelle). */
export function tokenGlyphs(token: Token): readonly string[] {
  switch (token.kind) {
    case 'digit':
      return [token.digit];
    case 'dot':
      return ['.'];
    case 'ee':
      return [GLYPH.exponent];
    case 'op':
      return [OPERATOR_GLYPHS[token.op]];
    case 'neg':
      return [GLYPH.negative];
    case 'lparen':
      return ['('];
    case 'rparen':
      return [')'];
    case 'ans':
      return ['a', 'n', 's'];
    case 'var':
      return [variableGlyph(token.name)];
    case 'store':
      return [GLYPH.store];
    case 'square':
      return ['\u00B2'];
    case 'caret':
      return ['^'];
    case 'fracbar':
      return [GLYPH.fracbar];
    case 'sqrtfn':
      return ['\u221A', '('];
    case 'rootfn':
      return ['\u02E3', '\u221A', '('];
    case 'recip':
      return [GLYPH.negative, '\u00B9'];
    case 'fd':
      return ['\u25B8', 'f', '\u25C2', '\u25B8', 'd'];
    case 'togglemark':
      // Handbuch-Abbildungen: „◂▸“ belegt eine Zeichenzelle („2π◂▸ 6.283185307“ passt in eine Zeile).
      return [TOGGLE_MARK];
    case 'fn':
      return Array.from(FUNCTION_TEXT[token.fn]);
    case 'comma':
      return [','];
    case 'factorial':
      return ['!'];
    case 'ncr':
      return [' ', 'n', 'C', 'r', ' '];
    case 'pi':
      return ['π'];
    case 'euler':
      return ['e'];
    case 'imag':
      return ['i'];
    case 'rand':
      return ['r', 'a', 'n', 'd'];
    case 'const':
      return CONSTANT_SYMBOLS[token.id];
    case 'list':
      return Array.from(token.name);
    case 'statvar':
      return Array.from(token.name);
    case 'userfn':
      return [token.fn, '('];
  }
}

/** Glyphen einer ganzen Tokenfolge. */
export function tokensGlyphs(tokens: readonly Token[]): string[] {
  return tokens.flatMap((token) => tokenGlyphs(token));
}

/** Anzahl der Zeichenzellen einer Tokenfolge. */
export function tokensWidth(tokens: readonly Token[]): number {
  return tokens.reduce((sum, token) => sum + tokenGlyphs(token).length, 0);
}

/**
 * Wandelt einen angezeigten Zahlentext (z. B. „⁻1.5ᴇ⁻3“) in Tokens um,
 * etwa zum Einfügen eines Ergebnisses aus dem Verlauf oder aus RECALL VAR.
 */
export function numberTextToTokens(text: string): Token[] {
  const tokens: Token[] = [];
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      tokens.push({ kind: 'digit', digit: ch as Digit });
    } else if (ch === '.') {
      tokens.push({ kind: 'dot' });
    } else if (ch === GLYPH.exponent) {
      tokens.push({ kind: 'ee' });
    } else if (ch === GLYPH.negative) {
      tokens.push({ kind: 'neg' });
    } else {
      throw new Error(`Kein Zahlzeichen: ${ch}`);
    }
  }
  return tokens;
}

/** Startet ein Token einen Operanden (für implizite Multiplikation)? */
export function startsOperand(token: Token | undefined): boolean {
  if (!token) {
    return false;
  }
  return (
    token.kind === 'digit' ||
    token.kind === 'dot' ||
    token.kind === 'lparen' ||
    token.kind === 'ans' ||
    token.kind === 'var' ||
    token.kind === 'neg' ||
    token.kind === 'sqrtfn' ||
    token.kind === 'fn' ||
    token.kind === 'pi' ||
    token.kind === 'euler' ||
    token.kind === 'imag' ||
    token.kind === 'rand' ||
    token.kind === 'const' ||
    token.kind === 'list' ||
    token.kind === 'statvar' ||
    token.kind === 'userfn'
  );
}
