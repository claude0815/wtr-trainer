import type { ConstantId } from './tokens';

/**
 * Physikalische Konstanten (SPEC 4.13, C-120 – C-122).
 *
 * Werte für Berechnungen: Tabelle der Lehrkraft vom 30.11.2026 (CODATA 2018, z. B.
 * h = 6.62607015×10⁻³⁴). Das deutsche Handbuch nennt noch ältere Werte
 * (z. B. h = 6.626070040×10⁻³⁴); maßgeblich ist die neuere Tabelle.
 * UNVERIFIED: OQ-10 – Kontrolle am Gerät: [2nd][constants] 3 [enter] → 6.62607015ᴇ⁻34.
 * Gesichert (Handbuch-Abbildungen): Register „NAMES“ und „UNITS“, Einträge
 * „c Speed Light“, „g GravityAccel“, „h Planck Const“ bzw. „c m/s“, „g m/s²“, „h J s“.
 * Festlegung der Lehrkraft (30.11.2026): Die übrigen 17 Texte werden im selben Stil
 * gewählt (höchstens 16 Zeichen je Zeile, Nummern ab 10 zweistellig) statt vom Gerät
 * abgelesen.
 */

export interface PhysicalConstant {
  readonly id: ConstantId;
  /** Text im Register NAMES (ohne Zeichen). */
  readonly name: string;
  /** Text im Register UNITS (ohne Zeichen). */
  readonly unit: string;
  /** Wert für Berechnungen (Tabelle der Lehrkraft, CODATA 2018). */
  readonly value: string;
}

export const PHYSICAL_CONSTANTS: readonly PhysicalConstant[] = [
  { id: 'c', name: 'Speed Light', unit: 'm/s', value: '299792458' },
  { id: 'g', name: 'GravityAccel', unit: 'm/s²', value: '9.80665' },
  { id: 'h', name: 'Planck Const', unit: 'J s', value: '6.62607015e-34' },
  { id: 'NA', name: 'Avogadro', unit: 'mol⁻¹', value: '6.02214076e23' },
  { id: 'R', name: 'Ideal Gas', unit: 'J/mol K', value: '8.314462618' },
  { id: 'me', name: 'Elec Mass', unit: 'kg', value: '9.1093837015e-31' },
  { id: 'mp', name: 'Proton Mass', unit: 'kg', value: '1.67262192369e-27' },
  { id: 'mn', name: 'NeutronMass', unit: 'kg', value: '1.67492749804e-27' },
  { id: 'mmu', name: 'Muon Mass', unit: 'kg', value: '1.883531627e-28' },
  { id: 'G', name: 'Grav Const', unit: 'm³/kg s²', value: '6.6743e-11' },
  { id: 'F', name: 'Faraday', unit: 'C/mol', value: '96485.33212' },
  { id: 'a0', name: 'BohrRadius', unit: 'm', value: '5.29177210903e-11' },
  { id: 're', name: 'ElecRadius', unit: 'm', value: '2.8179403262e-15' },
  { id: 'k', name: 'Boltzmann', unit: 'J/K', value: '1.380649e-23' },
  { id: 'e', name: 'Elec Charge', unit: 'C', value: '1.602176634e-19' },
  { id: 'u', name: 'Atomic Mass', unit: 'kg', value: '1.6605390666e-27' },
  { id: 'atm', name: 'Std Atmos', unit: 'Pa', value: '101325' },
  { id: 'eps0', name: 'Elec Const', unit: 'F/m', value: '8.8541878128e-12' },
  { id: 'mu0', name: 'Magn Const', unit: 'N/A²', value: '1.25663706212e-6' },
  { id: 'Cc', name: 'Coulomb', unit: 'm/F', value: '8.987551792261e9' },
];

const BY_ID = new Map(PHYSICAL_CONSTANTS.map((constant) => [constant.id, constant]));

export function constantValue(id: ConstantId): string {
  const constant = BY_ID.get(id);
  if (!constant) {
    throw new Error(`Unbekannte Konstante ${id}`);
  }
  return constant.value;
}
