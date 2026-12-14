import { describe, expect, it } from 'vitest';
import { cleanDomain } from './useSignInDomains';

describe('cleanDomain', () => {
  it('takes the domain from what the admin typed', () => {
    expect(cleanDomain(' Gitgi.COM ')).toBe('gitgi.com');
    expect(cleanDomain('@gitgi.com')).toBe('gitgi.com');
    expect(cleanDomain('ram@student.ioepc.edu.np')).toBe('student.ioepc.edu.np');
    expect(cleanDomain('  ')).toBe('');
  });
});
