/** Starts the page: the styles, then the app (see app/App.svelte). */
import { mount } from 'svelte';
import App from './app/App.svelte';
import './styles.ts';

mount(App, { target: document.body });
