import { testScale } from './testing/scale.ts';

// A file of its own, so it runs beside threes in eighths: the two in one file took 101 s, and the whole run waited for it (see testing/scale.ts).
testScale('threes', 3);
