import { approx, exact, type Value } from './exact';
import { isTemplate, slotOf, type Item, type Row, type Template } from './expr';
import { CalcError, ERR_ARGUMENT, ERR_SYNTAX, Num } from './numbers';
import {
  startsOperand,
  type BinaryOperator,
  type ConstantId,
  type FunctionName,
  type ListName,
  type StatVarName,
  type VariableName,
} from './tokens';

/**
 * Parser nach der Rangfolge der Operationen (SPEC 4.7, Handbuch):
 *  1 Klammern und Vorlagen · 2 Funktionen mit Klammer (sin( …) · 3 Funktionen hinter
 *  dem Argument (x², ⁻¹, !) · 4 Potenzen und Wurzeln · 5 Negation · 6 Brüche · 7 nCr
 *  8 ×, ÷, implizite Multiplikation · 9 +, − · 10 Umwandlung ▸f◂▸d · 11 Speichern.
 * Potenzen: FORMULAPR von rechts nach links, CLASSIC von links nach rechts (C-46).
 */

/** Wert, der beim Auswerten feststeht oder aus dem Zustand kommt. */
export type Constant = 'pi' | 'euler' | 'imag' | ConstantId;

export type Node =
  | { readonly type: 'number'; readonly value: Value; readonly pos: number }
  | { readonly type: 'constant'; readonly name: Constant; readonly pos: number }
  | { readonly type: 'var'; readonly name: VariableName; readonly pos: number }
  | { readonly type: 'ans'; readonly pos: number }
  | { readonly type: 'rand'; readonly pos: number }
  | { readonly type: 'list'; readonly name: ListName; readonly pos: number }
  | { readonly type: 'statvar'; readonly name: StatVarName; readonly pos: number }
  | { readonly type: 'userfn'; readonly fn: 'f' | 'g'; readonly arg: Node; readonly pos: number }
  | { readonly type: 'negate'; readonly arg: Node; readonly pos: number }
  | {
      readonly type: 'binary';
      readonly op: BinaryOperator;
      readonly left: Node;
      readonly right: Node;
      readonly pos: number;
      /** Stelle, an der die Rechnung ausgelöst wird (siehe `trigger`). */
      readonly end?: number;
    }
  | { readonly type: 'frac'; readonly num: Node; readonly den: Node; readonly pos: number }
  | { readonly type: 'power'; readonly base: Node; readonly exponent: Node; readonly pos: number }
  | { readonly type: 'root'; readonly index: Node; readonly arg: Node; readonly pos: number }
  | { readonly type: 'sqrt'; readonly arg: Node; readonly pos: number }
  | { readonly type: 'square'; readonly arg: Node; readonly pos: number }
  | { readonly type: 'recip'; readonly arg: Node; readonly pos: number }
  | { readonly type: 'factorial'; readonly arg: Node; readonly pos: number }
  | { readonly type: 'ncr'; readonly n: Node; readonly r: Node; readonly pos: number }
  | {
      readonly type: 'call';
      readonly fn: FunctionName;
      readonly args: readonly Node[];
      readonly pos: number;
      /** Stelle, an der die Rechnung ausgelöst wird (siehe `trigger`). */
      readonly end?: number;
    }
  | {
      readonly type: 'series';
      readonly kind: 'sum' | 'prod';
      readonly body: Node;
      readonly variable: VariableName;
      readonly lower: Node;
      readonly upper: Node;
      readonly pos: number;
    }
  | { readonly type: 'convert'; readonly arg: Node; readonly pos: number }
  | {
      readonly type: 'store';
      readonly expr: Node;
      readonly name: VariableName | 'rand';
      readonly pos: number;
    };

export type PowerOrder = 'right' | 'left';

/** Anzahl der Argumente je Funktion (Handbuch, Syntaxangaben). */
const ARITY: Readonly<Record<FunctionName, number>> = {
  sin: 1,
  cos: 1,
  tan: 1,
  asin: 1,
  acos: 1,
  atan: 1,
  sinh: 1,
  cosh: 1,
  tanh: 1,
  asinh: 1,
  acosh: 1,
  atanh: 1,
  ln: 1,
  log: 1,
  logBase: 2,
  exp: 1,
  pow10: 1,
  abs: 1,
  round: 2,
  iPart: 1,
  fPart: 1,
  int: 1,
  mod: 2,
  randint: 2,
  conj: 1,
  real: 1,
  imag: 1,
  sum: 4,
  prod: 4,
};

/** Gerät (Sitzung C): Die Laufvariable der Σ- und Π-Vorlage ist fest x. */
export const SERIES_VARIABLE: VariableName = 'x';

const POSTFIX_KINDS: ReadonlySet<string> = new Set(['square', 'recip', 'factorial']);

export function parse(row: Row, order: PowerOrder = 'right'): Node {
  return new Parser(row, order, null).parseAll(true);
}

class Parser {
  private index = 0;

  /**
   * @param errorAt Fehlerposition für Zeilen in Vorlagen: die Stelle der Vorlage
   *   in der obersten Zeile (dorthin springt der Cursor nach [clear]).
   */
  constructor(
    private readonly row: Row,
    private readonly order: PowerOrder,
    private readonly errorAt: number | null,
  ) {}

  parseAll(top: boolean): Node {
    if (this.row.length === 0) {
      throw this.syntax();
    }
    const node = top ? this.parseStore() : this.parseConvert();
    if (this.index < this.row.length) {
      throw this.syntax();
    }
    return node;
  }

  private peek(): Item | undefined {
    return this.row[this.index];
  }

  private kindOf(item: Item | undefined): string | undefined {
    return item?.kind;
  }

  private at(position: number): number {
    return this.errorAt ?? position;
  }

  /**
   * Stelle, an der eine Rechnung ausgelöst wird: das nächste Zeichen nach dem
   * rechten Operanden bzw. die schließende Klammer einer Funktion; am
   * Zeilenende das Zeilenende. Gerät (Sitzung E): Nach `[clear]` steht der
   * Cursor bei `12+1÷0` und `9ᴇ99×10` am Zeilenende, bei `5+ln(0)` auf der `)`.
   * UNVERIFIED: OQ-09 – Fehler mitten in der Zeile (z. B. `1÷0+5` → auf dem `+`).
   */
  private trigger(): number {
    return this.at(Math.min(this.index, this.row.length));
  }

  private syntax(position = this.index): CalcError {
    return new CalcError(ERR_SYNTAX, this.at(Math.min(position, this.row.length)));
  }

  private sub(row: Row): Node {
    return new Parser(row, this.order, this.at(this.index)).parseAll(false);
  }

  /** Stufe 11: `Ausdruck → Variable` bzw. `→ rand` (Startwert), nur am Ende der Eingabe. */
  private parseStore(): Node {
    const expr = this.parseConvert();
    if (this.kindOf(this.peek()) !== 'store') {
      return expr;
    }
    const pos = this.at(this.index);
    this.index++;
    const target = this.peek();
    if (target?.kind === 'var') {
      this.index++;
      return { type: 'store', expr, name: target.name, pos };
    }
    if (target?.kind === 'rand') {
      this.index++;
      return { type: 'store', expr, name: 'rand', pos };
    }
    throw this.syntax();
  }

  /** Stufe 10: Umwandlung ▸f◂▸d. */
  private parseConvert(): Node {
    let node = this.parseAdditive();
    while (this.kindOf(this.peek()) === 'fd') {
      node = { type: 'convert', arg: node, pos: this.at(this.index) };
      this.index++;
    }
    return node;
  }

  /** Stufe 9: Addition und Subtraktion. */
  private parseAdditive(): Node {
    let left = this.parseMultiplicative();
    for (;;) {
      const next = this.peek();
      if (next?.kind !== 'op' || (next.op !== '+' && next.op !== '-')) {
        return left;
      }
      const pos = this.at(this.index);
      this.index++;
      const right = this.parseMultiplicative();
      left = { type: 'binary', op: next.op, left, right, pos, end: this.trigger() };
    }
  }

  private startsOperand(item: Item | undefined): boolean {
    if (isTemplate(item)) {
      return item.kind !== 'pow';
    }
    return startsOperand(item);
  }

  /** Stufe 8: Multiplikation, implizite Multiplikation und Division. */
  private parseMultiplicative(): Node {
    let left = this.parseCombination();
    for (;;) {
      const next = this.peek();
      if (next?.kind === 'op' && (next.op === '*' || next.op === '/')) {
        const pos = this.at(this.index);
        this.index++;
        const right = this.parseCombination();
        left = { type: 'binary', op: next.op, left, right, pos, end: this.trigger() };
      } else if (this.startsOperand(next)) {
        // C-27, Gerät: 3(4), 2x, x2 = x·2, 2⁻3 = 2·(−3).
        const pos = this.at(this.index);
        const right = this.parseCombination();
        left = { type: 'binary', op: '*', left, right, pos, end: this.trigger() };
      } else {
        return left;
      }
    }
  }

  /** Stufe 7: nCr. */
  private parseCombination(): Node {
    let left = this.parseFraction();
    while (this.kindOf(this.peek()) === 'ncr') {
      const pos = this.at(this.index);
      this.index++;
      left = { type: 'ncr', n: left, r: this.parseFraction(), pos };
    }
    return left;
  }

  /** Stufe 6: Bruch in der Zeile (CLASSIC, dicker Bruchstrich). */
  private parseFraction(): Node {
    let left = this.parseUnary();
    while (this.kindOf(this.peek()) === 'fracbar') {
      const pos = this.at(this.index);
      this.index++;
      left = { type: 'frac', num: left, den: this.parseUnary(), pos };
    }
    return left;
  }

  /** Stufe 5: Negation `(−)`. */
  private parseUnary(): Node {
    if (this.kindOf(this.peek()) === 'neg') {
      const pos = this.at(this.index);
      this.index++;
      return { type: 'negate', arg: this.parseUnary(), pos };
    }
    return this.parsePower();
  }

  /** Stufe 4: Potenzen und Wurzeln. */
  private parsePower(): Node {
    const operands: Node[] = [this.parsePostfix()];
    const operators: { kind: 'power' | 'root'; pos: number }[] = [];
    for (;;) {
      const next = this.peek();
      const pos = this.at(this.index);
      if (isTemplate(next) && next.kind === 'pow') {
        this.index++;
        operators.push({ kind: 'power', pos });
        operands.push(this.sub(next.exp));
      } else if (next?.kind === 'caret') {
        this.index++;
        operators.push({ kind: 'power', pos });
        operands.push(this.parseExponentOperand());
      } else if (next?.kind === 'rootfn') {
        this.index++;
        operators.push({ kind: 'root', pos });
        operands.push(this.parseGroupRest());
      } else if (next !== undefined && POSTFIX_KINDS.has(next.kind)) {
        // x², ⁻¹ bzw. ! nach einer Potenz wirkt auf die ganze Potenz.
        const folded = this.fold(operands, operators);
        operands.splice(0, operands.length, this.postfix(folded));
        operators.splice(0);
      } else {
        return this.fold(operands, operators);
      }
    }
  }

  private parseExponentOperand(): Node {
    if (this.kindOf(this.peek()) === 'neg') {
      const pos = this.at(this.index);
      this.index++;
      return { type: 'negate', arg: this.parseExponentOperand(), pos };
    }
    return this.parsePostfix();
  }

  private fold(operands: Node[], operators: { kind: 'power' | 'root'; pos: number }[]): Node {
    const combine = (left: Node, operator: { kind: 'power' | 'root'; pos: number }, right: Node): Node =>
      operator.kind === 'power'
        ? { type: 'power', base: left, exponent: right, pos: operator.pos }
        : { type: 'root', index: left, arg: right, pos: operator.pos };
    if (this.order === 'right') {
      let node = operands[operands.length - 1] as Node;
      for (let i = operators.length - 1; i >= 0; i--) {
        node = combine(operands[i] as Node, operators[i] as { kind: 'power' | 'root'; pos: number }, node);
      }
      return node;
    }
    let node = operands[0] as Node;
    operators.forEach((operator, i) => {
      node = combine(node, operator, operands[i + 1] as Node);
    });
    return node;
  }

  private postfix(node: Node): Node {
    let result = node;
    for (let next = this.peek(); next !== undefined && POSTFIX_KINDS.has(next.kind); next = this.peek()) {
      const type = next.kind === 'square' ? 'square' : next.kind === 'recip' ? 'recip' : 'factorial';
      result = { type, arg: result, pos: this.at(this.index) };
      this.index++;
    }
    return result;
  }

  /** Stufe 3: Funktionen hinter dem Argument (x², ⁻¹, !), von links nach rechts. */
  private parsePostfix(): Node {
    return this.postfix(this.parsePrimary());
  }

  /** Rest einer Klammergruppe bis `)` oder Zeilenende (fehlende Klammern werden ergänzt). */
  private parseGroupRest(): Node {
    if (this.kindOf(this.peek()) === 'rparen') {
      throw this.syntax();
    }
    const inner = this.parseAdditive();
    this.closeGroup();
    return inner;
  }

  private closeGroup(): void {
    const close = this.peek();
    if (close?.kind === 'rparen') {
      this.index++;
    } else if (close !== undefined) {
      throw this.syntax();
    }
    // Gerät: Fehlende schließende Klammern am Ende werden ergänzt (C-61).
  }

  /** Argumente einer Funktion bis `)` oder Zeilenende, getrennt durch Kommas. */
  private parseArguments(fn: FunctionName, pos: number): Node[] {
    const args = this.parseArgumentList();
    if (args.length !== ARITY[fn]) {
      throw new CalcError(ERR_ARGUMENT, pos);
    }
    return args;
  }

  /** Stelle der schließenden Klammer der zuletzt gelesenen Argumentliste. */
  private closeAt = 0;

  private parseArgumentList(): Node[] {
    const args: Node[] = [];
    for (;;) {
      const next = this.kindOf(this.peek());
      if (next === 'rparen' || next === 'comma' || next === undefined) {
        throw this.syntax();
      }
      args.push(this.parseAdditive());
      if (this.kindOf(this.peek()) !== 'comma') {
        break;
      }
      this.index++;
    }
    this.closeAt = this.trigger();
    this.closeGroup();
    return args;
  }

  private parseCall(fn: FunctionName, pos: number): Node {
    const args = this.parseArguments(fn, pos);
    if (fn === 'sum' || fn === 'prod') {
      // Handbuch (CLASSIC): sum(Ausdruck, Variable, untere, obere).
      const [body, variable, lower, upper] = args as [Node, Node, Node, Node];
      if (variable.type !== 'var') {
        throw new CalcError(ERR_ARGUMENT, pos);
      }
      return { type: 'series', kind: fn, body, variable: variable.name, lower, upper, pos };
    }
    return { type: 'call', fn, args, pos, end: this.closeAt };
  }

  private parseTemplate(item: Template, pos: number): Node {
    const slot = (name: Parameters<typeof slotOf>[1]): Node => this.subAt(slotOf(item, name), pos);
    switch (item.kind) {
      case 'frac':
        return { type: 'frac', num: slot('num'), den: slot('den'), pos };
      case 'sqrt':
        return { type: 'sqrt', arg: slot('arg'), pos };
      case 'root':
        return { type: 'root', index: slot('index'), arg: slot('arg'), pos };
      case 'logbase':
        return { type: 'call', fn: 'logBase', args: [slot('arg'), slot('base')], pos };
      case 'exp':
      case 'pow10':
        return { type: 'call', fn: item.kind, args: [slot('exp')], pos };
      case 'abs':
        return { type: 'call', fn: 'abs', args: [slot('arg')], pos };
      case 'sum':
      case 'prod':
        return {
          type: 'series',
          kind: item.kind,
          body: slot('body'),
          variable: SERIES_VARIABLE,
          lower: slot('lower'),
          upper: slot('upper'),
          pos,
        };
      case 'pow':
        throw this.syntax(this.index - 1);
    }
  }

  /** Stufe 1 und 2: Zahlen, Konstanten, Variablen, ans, Klammern, Funktionen, Vorlagen. */
  private parsePrimary(): Node {
    const item = this.peek();
    const pos = this.at(this.index);
    if (isTemplate(item)) {
      this.index++;
      return this.parseTemplate(item, pos);
    }
    switch (item?.kind) {
      case 'digit':
      case 'dot':
        return this.parseNumber();
      case 'var':
        this.index++;
        return { type: 'var', name: item.name, pos };
      case 'ans':
        this.index++;
        return { type: 'ans', pos };
      case 'pi':
      case 'euler':
      case 'imag':
        this.index++;
        return { type: 'constant', name: item.kind, pos };
      case 'const':
        this.index++;
        return { type: 'constant', name: item.id, pos };
      case 'rand':
        this.index++;
        return { type: 'rand', pos };
      case 'list':
        this.index++;
        return { type: 'list', name: item.name, pos };
      case 'statvar':
        this.index++;
        return { type: 'statvar', name: item.name, pos };
      case 'userfn': {
        this.index++;
        const args = this.parseArgumentList();
        if (args.length !== 1) {
          throw new CalcError(ERR_ARGUMENT, pos);
        }
        return { type: 'userfn', fn: item.fn, arg: args[0] as Node, pos };
      }
      case 'lparen':
        this.index++;
        return this.parseGroupRest();
      case 'sqrtfn':
        this.index++;
        return { type: 'sqrt', arg: this.parseGroupRest(), pos };
      case 'fn':
        this.index++;
        return this.parseCall(item.fn, pos);
      default:
        throw this.syntax();
    }
  }

  private subAt(row: Row, position: number): Node {
    return new Parser(row, this.order, this.errorAt ?? position).parseAll(false);
  }

  /**
   * Zahl: Ziffern mit höchstens einem Punkt, optional `ᴇ`, `⁻` und Exponent.
   * Ganze Zahlen sind exakt; ein Dezimalpunkt oder ein negativer Exponent
   * ergibt eine Dezimalzahl (Handbuch: Dezimaleingabe → Dezimalergebnis).
   */
  private parseNumber(): Node {
    const start = this.index;
    let mantissa = '';
    let dots = 0;
    for (let item = this.peek(); item?.kind === 'digit' || item?.kind === 'dot'; item = this.peek()) {
      if (item.kind === 'dot') {
        dots++;
        if (dots > 1) {
          throw this.syntax();
        }
        mantissa += '.';
      } else {
        mantissa += item.digit;
      }
      this.index++;
    }
    if (mantissa === '.') {
      throw this.syntax(start);
    }
    let exponent = '';
    if (this.kindOf(this.peek()) === 'ee') {
      this.index++;
      if (this.kindOf(this.peek()) === 'neg') {
        exponent = '-';
        this.index++;
      }
      let digits = 0;
      for (let item = this.peek(); item?.kind === 'digit'; item = this.peek()) {
        exponent += item.digit;
        digits++;
        this.index++;
      }
      if (digits === 0) {
        throw this.syntax();
      }
    }
    const pos = this.at(start);
    const text = exponent ? `${mantissa}e${exponent}` : mantissa;
    // UNVERIFIED: OQ-33 – ganze Zahl mit EE (5ᴇ3) zählt als exakt (Handbuch-Abbildung 5ᴇ3/2ᴇ4 → 1/4).
    if (dots === 0 && !exponent.startsWith('-')) {
      const value = new Num(text);
      if (value.e < 100) {
        return { type: 'number', value: exact(BigInt(value.toFixed(0)), 1n, 1n, 0, false, pos), pos };
      }
    }
    return { type: 'number', value: approx(new Num(text), pos), pos };
  }
}
