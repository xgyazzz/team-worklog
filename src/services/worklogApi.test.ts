import { describe, expect, it } from 'vitest';
import { buildShareableConnectUrl } from './worklogApi';

describe('worklogApi URL helpers', () => {
  it('builds a one-click URL including access key by default', () => {
    const url = buildShareableConnectUrl({
      endpointUrl: 'https://script.google.com/macros/s/TEST_ID/exec',
      accessKey: 'secret123',
    });
    expect(url).toContain('endpoint=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FTEST_ID%2Fexec');
    expect(url).toContain('key=secret123');
  });

  it('omits access key when includeKey is false for safer sharing', () => {
    const url = buildShareableConnectUrl(
      {
        endpointUrl: 'https://script.google.com/macros/s/TEST_ID/exec',
        accessKey: 'secret123',
      },
      false
    );
    expect(url).toContain('endpoint=');
    expect(url).not.toContain('key=');
    expect(url).not.toContain('secret123');
  });
});
