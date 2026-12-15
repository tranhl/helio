/** Starts the component gallery (ui.html): the app's styles and the gallery's own, then the gallery (Gallery.svelte). */
import { mount } from 'svelte';
import Gallery from './Gallery.svelte';
import '../../styles.ts';
import './gallery.css';

mount(Gallery, { target: document.body });
