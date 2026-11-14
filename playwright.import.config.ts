import {defineConfig} from '@playwright/test';
import base from './playwright.rsvp.config';
export default defineConfig({...base, testMatch: 'import.spec.ts'});
