import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InlineCodeText } from '../InlineCodeText';

describe('InlineCodeText', () => {
  it('renders backtick spans as code and leaves other text as plain text', () => {
    const { container } = render(<InlineCodeText text="Cek `orderId` lalu `<b>x</b>` dan ``" />);
    const codes = [...container.querySelectorAll('code')].map((node) => node.textContent);
    expect(codes).toEqual(['orderId', '<b>x</b>']);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('Cek orderId lalu <b>x</b> dan ``');
  });
});
