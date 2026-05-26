import { describe, test, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const tokensCss = fs.readFileSync(
	path.resolve(__dirname, '../styles/tokens.css'),
	'utf-8'
);

const TOKENS = [
	'--bg',
	'--surface',
	'--surface-alt',
	'--fg',
	'--fg-strong',
	'--muted',
	'--border',
	'--border-strong',
	'--green-50',
	'--green-100',
	'--green-200',
	'--green-400',
	'--green-500',
	'--green-600',
	'--green-700',
	'--green-800',
	'--accent',
	'--accent-hover',
	'--accent-light',
	'--accent-text',
	'--success',
	'--success-bg',
	'--warning',
	'--warning-bg',
	'--danger',
	'--danger-bg',
	'--info',
	'--info-bg',
	'--font-display',
	'--font-body',
	'--font-mono',
	'--space-1',
	'--space-2',
	'--space-3',
	'--space-4',
	'--space-5',
	'--space-6',
	'--space-8',
	'--space-10',
	'--space-12',
	'--space-16',
	'--space-20',
	'--radius-sm',
	'--radius-md',
	'--radius-lg',
	'--radius-xl',
	'--shadow-sm',
	'--shadow-md',
	'--shadow-lg',
];

describe('Design Tokens', () => {
	describe('CSS Custom Properties', () => {
		TOKENS.forEach((token) => {
			test(`${token} is defined`, () => {
				expect(tokensCss).toContain(token);
			});
		});
	});

	describe('Root Block', () => {
		test(':root block exists', () => {
			expect(tokensCss).toMatch(/:root\s*\{/);
		});

		test(':root block is closed', () => {
			const rootOpenCount = (tokensCss.match(/:root\s*\{/g) || []).length;
			const rootCloseCount = (tokensCss.match(/\}/g) || []).length;
			expect(rootOpenCount).toBe(rootCloseCount);
		});
	});
});
