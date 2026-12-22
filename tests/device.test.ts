import { describe, expect, it } from 'vitest';
import { chip } from '../src/render/device';

describe('picture quality by graphics chip', () => {
  it('gives strong phones the full picture', () => { for (const n of ['Adreno (TM) 740', 'Adreno (TM) 650', 'Adreno (TM) 830', 'Mali-G78', 'Mali-G710 MC10', 'ANGLE (ARM, Mali-G715, OpenGL ES 3.2)', 'Immortalis-G715', 'Samsung Xclipse 920']) expect(chip(n), n).toBe('high'); });
  it('gives the middle class a lighter one', () => { for (const n of ['Adreno (TM) 619', 'Adreno (TM) 642L', 'Adreno (TM) 710', 'Mali-G57 MC2', 'Mali-G68', 'Mali-G610']) expect(chip(n), n).toBe('medium'); });
  it('keeps old and cheap phones fluid', () => { for (const n of ['Adreno (TM) 506', 'Adreno (TM) 610', 'Mali-G52', 'Mali-T830', 'PowerVR Rogue GE8320']) expect(chip(n), n).toBe('low'); });
  it('tries the middle when it does not know the chip', () => expect(chip('Something New 9000')).toBe('medium'));
});
