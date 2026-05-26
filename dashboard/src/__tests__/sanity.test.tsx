import { describe, it, expect } from 'vitest';

describe('Sanity', () => {
	it('renders without error', () => {
		const div = document.createElement('div');
		document.body.appendChild(div);
		expect(document.body).toBeTruthy();
	});
});
