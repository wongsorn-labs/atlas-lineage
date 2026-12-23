import type { FaceLook } from './Face';

export type SampleId = 'grandpa' | 'grandma' | 'dad' | 'mum' | 'me' | 'sister' | 'boy' | 'may' | 'arm' | 'nid';

export interface SamplePerson {
  id: SampleId;
  look: FaceLook;
  lat: number;
  lng: number;
}

// Invented people; their names and details are in the locale files under `landing.people`.
export const SAMPLE_PEOPLE: SamplePerson[] = [
  { id: 'grandpa', lat: 18.79, lng: 98.98, look: { hair: 'balding', hairColor: '#b9b4aa', skin: '#d9a57c', shirt: '#4f7a5b', backdrop: '#cfe3b4', glasses: true } },
  { id: 'grandma', lat: 17.88, lng: 102.74, look: { hair: 'bun', hairColor: '#c4beb4', skin: '#e3b48d', shirt: '#a85f3b', backdrop: '#f5dfa0' } },
  { id: 'dad', lat: 16.82, lng: 100.27, look: { hair: 'short', hairColor: '#4a4038', skin: '#cf9870', shirt: '#2f5d43', backdrop: '#f2cf72' } },
  { id: 'mum', lat: 15.23, lng: 104.86, look: { hair: 'bob', hairColor: '#38281f', skin: '#e6b893', shirt: '#c98a2c', backdrop: '#d5e6bd' } },
  { id: 'me', lat: 13.75, lng: 100.5, look: { hair: 'short', hairColor: '#231a15', skin: '#dca880', shirt: '#f4efe2', backdrop: '#7fb069' } },
  { id: 'sister', lat: 15.0, lng: 103.1, look: { hair: 'long', hairColor: '#2c1f18', skin: '#e6b893', shirt: '#6f9f5a', backdrop: '#f0d9bd' } },
  { id: 'boy', lat: 12.6, lng: 102.1, look: { hair: 'curly', hairColor: '#1f1814', skin: '#b9805a', shirt: '#d9a62e', backdrop: '#c9ddb0' } },
  { id: 'may', lat: 9.14, lng: 99.33, look: { hair: 'bob', hairColor: '#5b3a24', skin: '#ecc3a0', shirt: '#38674a', backdrop: '#f3d27c', glasses: true } },
  { id: 'arm', lat: 7.2, lng: 100.6, look: { hair: 'short', hairColor: '#2a201a', skin: '#c68e66', shirt: '#8a5a3a', backdrop: '#dfe9c8' } },
  { id: 'nid', lat: 10.8, lng: 106.7, look: { hair: 'long', hairColor: '#1d1613', skin: '#e9bd98', shirt: '#b5533c', backdrop: '#eadfc6' } },
];

export const lookOf = (id: SampleId): FaceLook => SAMPLE_PEOPLE.find((p) => p.id === id)!.look;
