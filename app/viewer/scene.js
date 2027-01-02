import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import air13M2Outline from './layouts/air-13-m2.json';
import air15M2Outline from './layouts/air-15-m2.json';
import neo2026Outline from './layouts/neo-2026.json';
import pro14M1ProOutline from './layouts/pro-14-m1-pro.json';
import pro16M1ProOutline from './layouts/pro-16-m1-pro.json';
import air13M2FibreMaskUrl from './fibres/air-13-m2.bin?url';
import air15M2FibreMaskUrl from './fibres/air-15-m2.bin?url';
import neo2026FibreMaskUrl from './fibres/neo-2026.bin?url';
import pro14M1ProFibreMaskUrl from './fibres/pro-14-m1-pro.bin?url';
import pro16M1ProFibreMaskUrl from './fibres/pro-16-m1-pro.bin?url';
import { viewerMessages as localizedViewerMessages } from '../i18n';

const params = new URLSearchParams(location.search);
const captureMode = params.has('capture') || params.has('t');
let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let viewerMessages = localizedViewerMessages.en;

function viewerText(template, values = {}) {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);
}
const stage = document.getElementById('stage');
const viewerRoot = document.getElementById('viewer');
const loading = document.getElementById('loading');
const loadingTitle = document.getElementById('loading-title');
const loadingDetail = document.getElementById('loading-detail');
const loadingPercentage = document.getElementById('loading-percentage');

const loadingScrollLock = {
  htmlOverflow: document.documentElement.style.overflow,
  bodyOverflow: document.body.style.overflow,
  scrollRestoration: history.scrollRestoration,
};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
document.documentElement.style.overflow = 'hidden';
document.body.style.overflow = 'hidden';
function blockLoadingTabFocus(event) {
  if (event.key !== 'Tab') return;
  const reloadButton = document.getElementById('loading-reload');
  if (reloadButton && reloadButton.getClientRects().length > 0) return;
  event.preventDefault();
}
document.addEventListener('keydown', blockLoadingTabFocus, true);
function unlockLoadingScroll() {
  document.documentElement.style.overflow = loadingScrollLock.htmlOverflow;
  document.body.style.overflow = loadingScrollLock.bodyOverflow;
  if ('scrollRestoration' in history) history.scrollRestoration = loadingScrollLock.scrollRestoration;
  document.removeEventListener('keydown', blockLoadingTabFocus, true);
}
const loadingClassObserver = new MutationObserver(() => {
  if (loading.classList.contains('done') || loading.classList.contains('failed')) {
    unlockLoadingScroll();
    loadingClassObserver.disconnect();
  }
});
loadingClassObserver.observe(loading, { attributes: true, attributeFilter: ['class'] });
window.addEventListener('pagehide', unlockLoadingScroll, { once: true });
const statusLabel = document.getElementById('view-status');
const viewButtons = [...document.querySelectorAll('[data-view]')];
const rotateButton = document.getElementById('rotate');
const stageSelector = document.getElementById('stage-selector');
const stageButtons = [...document.querySelectorAll('[data-stage]')];
const fibreButton = document.getElementById('fibres');
const hintText = document.getElementById('interaction-hint');
const materialSettingsButton = document.getElementById('material-settings');
const materialPanel = document.getElementById('material-panel');
const closeMaterialButton = document.getElementById('close-material');
const colourGroup = document.getElementById('alcantara-colour-options');
const colourButtons = () => [...colourGroup.querySelectorAll('[data-alcantara-colour]')];
const macbookColourSection = document.getElementById('macbook-colour-section');
const macbookColourOptions = document.getElementById('macbook-colour-options');
const macbookColourValue = document.getElementById('macbook-colour-value');
const macbookColourStatus = document.getElementById('macbook-colour-status');
const layoutSelect = document.getElementById('layout-select');
const layoutDimensions = document.getElementById('layout-dimensions');
const layoutStatus = document.getElementById('layout-status');

const SCENE_UNITS_PER_MM = 4.6 / 304.1;
const MACBOOK_FINISHES = Object.freeze({
  midnight: { label: 'Midnight', swatch: '#303b49' },
  starlight: { label: 'Starlight', swatch: '#d9cbb8' },
  'space-gray': { label: 'Space Gray', swatch: '#7d7f82' },
  silver: { label: 'Silver', swatch: '#d8dadd' },
  blush: { label: 'Blush', swatch: '#e6b8b2' },
  citrus: { label: 'Citrus', swatch: '#e6dc55' },
  indigo: { label: 'Indigo', swatch: '#405078' },
  black: { label: 'Black', swatch: '#26282b' },
});
const MACBOOK_LAYOUTS = Object.freeze({
  'air-13-m2': {
    label: 'Macbook Air 13', outline: air13M2Outline,
    laser: '/textures/sololit-inner.webp', laserHeight: '/textures/sololit-laser-height.webp',
    fibreMask: air13M2FibreMaskUrl, defaultFinish: 'silver',
    finishOrder: ['midnight', 'starlight', 'space-gray', 'silver'],
    variants: {
      midnight: { model: '/models/macbook-air-m2.glb', deckNode: 'pcAIHBUUzLAVIYr' },
      starlight: { model: '/models/macbook-air-m2-starlight.glb', deckNode: 'FEsLHicABIjnarb' },
      'space-gray': { model: '/models/macbook-air-m2-space-gray.glb', deckNode: 'bEKmIkFEmpaUIyC' },
      silver: { model: '/models/macbook-air-m2-silver.glb', deckNode: 'TbhqeGXyPHXriqd' },
    },
  },
  'air-15-m2': {
    label: 'Macbook Air 15', outline: air15M2Outline,
    laser: '/textures/air-15-m2-laser.webp', laserHeight: '/textures/air-15-m2-laser-height.webp',
    fibreMask: air15M2FibreMaskUrl, defaultFinish: 'silver',
    finishOrder: ['midnight', 'starlight', 'space-gray', 'silver'],
    variants: {
      midnight: { model: '/models/air15-midnight.glb', deckNode: 'lgxGdOGftNncQFc' },
      starlight: { model: '/models/air15-starlight.glb', deckNode: 'VDXzrAiEQiWWwRE' },
      'space-gray': { model: '/models/air15-space-gray.glb', deckNode: 'XqeRgCAwdOOhsbZ' },
      silver: { model: '/models/air15-silver.glb', deckNode: 'XqeRgCAwdOOhsbZ' },
    },
  },
  'neo-2026': {
    label: 'Macbook Neo', outline: neo2026Outline,
    laser: '/textures/neo-2026-laser.webp', laserHeight: '/textures/neo-2026-laser-height.webp',
    fibreMask: neo2026FibreMaskUrl, defaultFinish: 'silver',
    finishOrder: ['silver', 'blush', 'citrus', 'indigo'],
    variants: {
      silver: { model: '/models/neo-silver.glb', deckNode: 'IYjUsjnVPLevabB' },
      blush: { model: '/models/neo-blush.glb', deckNode: 'IYjUsjnVPLevabB' },
      citrus: { model: '/models/neo-citrus.glb', deckNode: 'IYjUsjnVPLevabB' },
      indigo: { model: '/models/neo-indigo.glb', deckNode: 'IYjUsjnVPLevabB' },
    },
  },
  'pro-14-m1-pro': {
    label: 'Macbook Pro 14', outline: pro14M1ProOutline,
    laser: '/textures/pro-14-m1-pro-laser.webp', laserHeight: '/textures/pro-14-m1-pro-laser-height.webp',
    fibreMask: pro14M1ProFibreMaskUrl, defaultFinish: 'silver',
    finishOrder: ['silver', 'space-gray', 'black'],
    variants: {
      silver: { model: '/models/pro14-silver.glb', deckNode: 'rItVXVmCeaqIzJd' },
      'space-gray': { model: '/models/pro14-space-gray.glb', deckNode: 'rItVXVmCeaqIzJd' },
      black: { model: '/models/pro14-space-gray.glb', deckNode: 'rItVXVmCeaqIzJd', enclosureTreatment: 'black' },
    },
  },
  'pro-16-m1-pro': {
    label: 'Macbook Pro 16', outline: pro16M1ProOutline,
    laser: '/textures/pro-16-m1-pro-laser.webp', laserHeight: '/textures/pro-16-m1-pro-laser-height.webp',
    fibreMask: pro16M1ProFibreMaskUrl, defaultFinish: 'silver',
    finishOrder: ['silver', 'space-gray', 'black'],
    variants: {
      silver: { model: '/models/pro16-silver.glb', deckNode: 'SDuwtEsnNduSSwf' },
      'space-gray': { model: '/models/pro16-space-gray.glb', deckNode: 'SDuwtEsnNduSSwf' },
      black: { model: '/models/pro16-space-gray.glb', deckNode: 'SDuwtEsnNduSSwf', enclosureTreatment: 'black' },
    },
  },
});

// Exact linear PBR values measured from the supplied finish GLBs. Each map
// keys the canonical Silver material name to its finish-specific uniforms.
const MACBOOK_FINISH_MATERIALS = {"air-13-m2":{"midnight":{"ZHadstsYCeVEPRn":{"c":[0.023673,0.029305419,0.039000001]},"mnzBBmMzLpGXRRD":{"c":[0.102582999,0.126990139,0.169],"r":0.400000006},"rmhGaUTzHbsAQML":{"c":[0.121399999,0.150284246,0.200000003],"r":0.460000008},"WggUzNMsLbYVJSs":{"c":[0.034150001,0.039124787,0.050000001],"m":0,"r":0.400000006},"XBvEtrxThBOanGk":{"c":[0.400000006,0.400000006,0.400000006],"r":0.001},"EpYsRdKCeHWCTHJ":{"c":[0.061913997,0.076644935,0.101999998],"m":0,"r":0.400000006},"vIccoaEgeQqEPEv":{"c":[0.023673,0.029305419,0.039000001]},"EmHDehzVAtuNwyx":{"c":[0.102582999,0.126990139,0.169],"m":0,"r":0.400000006},"WQfXewAfASAYvHD":{"c":[0.102582999,0.126990139,0.169],"r":0.550000012},"kbkYaeZfNTINIoE":{"c":[0.103,0.103,0.103],"r":0.01}},"starlight":{"kbkYaeZfNTINIoE":{"c":[0.879000008,0.684240878,0.424557],"r":0.01},"WQfXewAfASAYvHD":{"c":[0.879000008,0.78670603,0.663645029],"r":0.600000024},"ZHadstsYCeVEPRn":{"c":[0.096774191,0.086612999,0.073064514],"r":0.449999988},"mnzBBmMzLpGXRRD":{"c":[0.879000008,0.78670603,0.663645029],"r":0.449999988},"rmhGaUTzHbsAQML":{"c":[0.825806439,0.739097714,0.623483837],"r":0.460000008},"EpYsRdKCeHWCTHJ":{"c":[0.414027154,0.370554835,0.312590539],"m":0,"r":0.400000006},"WggUzNMsLbYVJSs":{"c":[0.85799998,0.767911017,0.647789955],"m":0,"r":0.400000006},"vIccoaEgeQqEPEv":{"c":[0.649999976,0.581750751,0.490749985],"r":0.449999988},"EmHDehzVAtuNwyx":{"c":[0.85799998,0.767911017,0.647789955],"m":0,"r":0.400000006}},"space-gray":{"WQfXewAfASAYvHD":{"c":[0.617499948,0.622916639,0.649999976],"r":0.550000012},"kbkYaeZfNTINIoE":{"c":[0.398692816,0.398692816,0.398692816],"r":0.01},"mnzBBmMzLpGXRRD":{"c":[0.617499948,0.622916639,0.649999976],"r":0.400000006},"WggUzNMsLbYVJSs":{"c":[0.064950004,0.0677692,0.075000003],"m":0,"r":0.400000006},"XBvEtrxThBOanGk":{"c":[0.400000006,0.400000006,0.400000006],"r":0.001},"EpYsRdKCeHWCTHJ":{"c":[0.174094856,0.17562215,0.183257923],"m":0,"r":0.400000006},"ZHadstsYCeVEPRn":{"c":[0.085806452,0.086559139,0.090322584],"r":0.400000006},"vIccoaEgeQqEPEv":{"c":[0.617499948,0.622916639,0.649999976],"r":0.400000006},"EmHDehzVAtuNwyx":{"c":[0.184374183,0.192377061,0.212903231],"m":0,"r":0.400000006},"rmhGaUTzHbsAQML":{"c":[0.594516098,0.599731147,0.625806451],"r":0.460000008}}},"air-15-m2":{"midnight":{"ZaxkfDKvxDRLUIv":{"c":[0.070069999,0.079379998,0.097999997]},"hxRmOzFAwIimCfK":{"c":[0.012,0.0141329,0.02],"m":0,"r":0.800000012},"qcpyPHFbyRhmAAw":{"c":[0.005,0.005,0.005],"r":0.01},"mMpUnnFKBEvgrpk":{"c":[0.0084,0.009898,0.014],"m":0,"r":0.899999976},"dQeBcsLVpvlEHty":{"c":[0.070069999,0.079379998,0.097999997]},"aCbennutmJaLkFU":{"c":[0.070069999,0.079379998,0.097999997]},"fjeLoJEeGcIjeUx":{"c":[0.0084,0.00988745,0.014],"m":0.200000003,"r":0.550000012},"qKVpVqylpwGTaeo":{"c":[0.015,0.018333299,0.025],"m":0,"r":0.400000006},"HuPmxFLmMbqwHUb":{"c":[0.012,0.0141333,0.02],"m":0,"r":0.800000012},"BehPNZplYiJnyAb":{"c":[0.016445,0.01863,0.023],"m":0,"r":0.649999976},"knJINxXnVTgPCfg":{"c":[0.065169998,0.076112799,0.097999997]},"vXhyEmgEuAQsPAy":{"c":[0.02145,0.0243,0.029999999],"m":0,"r":0.400000006},"XwqQQbvlEwLvuXQ":{"c":[0.070069999,0.079379998,0.097999997],"m":0,"r":0.400000006}},"starlight":{"ZaxkfDKvxDRLUIv":{"c":[0.625,0.582890987,0.521875024]},"qcpyPHFbyRhmAAw":{"c":[0.933000028,0.867471993,0.772523999],"r":0.01},"dQeBcsLVpvlEHty":{"c":[0.625,0.582890987,0.521875024]},"aCbennutmJaLkFU":{"c":[0.625,0.582890987,0.521875024]},"qKVpVqylpwGTaeo":{"c":[0.414000005,0.372583002,0.312570006],"m":0,"r":0.400000006},"BehPNZplYiJnyAb":{"c":[0.699999988,0.629971027,0.528500021],"m":0,"r":0.649999976},"knJINxXnVTgPCfg":{"c":[0.625,0.582890987,0.521875024]},"vXhyEmgEuAQsPAy":{"c":[0.5,0.449979007,0.377499998],"m":0,"r":0.400000006},"XwqQQbvlEwLvuXQ":{"c":[0.699999988,0.629971027,0.528500021],"m":0,"r":0.400000006}},"space-gray":{"ZaxkfDKvxDRLUIv":{"c":[0.17409,0.17562,0.18326]},"qcpyPHFbyRhmAAw":{"c":[0.18437,0.19238,0.2129],"r":0.01},"dQeBcsLVpvlEHty":{"c":[0.17409,0.17562,0.18326]},"aCbennutmJaLkFU":{"c":[0.17409,0.17562,0.18326]},"BehPNZplYiJnyAb":{"c":[0.17409,0.17562,0.18326],"m":0,"r":0.649999976},"knJINxXnVTgPCfg":{"c":[0.17409,0.17562,0.18326]},"vXhyEmgEuAQsPAy":{"c":[0.18437,0.19238,0.2129],"m":0,"r":0.400000006},"XwqQQbvlEwLvuXQ":{"c":[0.18437,0.19238,0.2129],"m":0,"r":0.400000006}}},"neo-2026":{"blush":{"UPulTUSNtwaSJxl":{"c":[1,0.63616699,0.629999995],"m":0.400000006},"XrZvzuidKgCcMWr":{"c":[0.850000024,0.644582987,0.637499988],"m":0.200000003,"r":0.550000012},"LpPERdJkupwUXNF":{"c":[1,0.75416702,0.75],"m":0.200000003,"r":0.550000012},"MyFKZJwTFMkKJZH":{"c":[1,0.758333027,0.75],"m":0.200000003,"r":0.300000012},"CIyTCPGAldnNfGM":{"c":[0.920000017,0.603366971,0.59799999],"m":0.300000012,"r":0.400000006},"KVZSQhfJQHQvYgL":{"c":[0.920000017,0.603366971,0.59799999],"m":0,"r":0.800000012},"RNuqjmcXvvUnMcF":{"c":[0.600000024,0.396752,0.389999986],"m":0,"r":0.5},"wzVnkwDCLKpZtry":{"c":[0.800000012,0.524667025,0.519999981],"m":0,"r":0.5},"ULqkeDqArmhsrXJ":{"c":[1,0.63616699,0.629999995],"m":0.349999994},"eQGVTkgZBnOSOIe":{"c":[0.600000024,0.3935,0.389999986],"m":0,"r":0.5},"KHHvFZfpkvtZonL":{"c":[1,0.63616699,0.629999995],"m":0.400000006},"rdGooAQcPGBkiCj":{"c":[0.870000005,0.527800024,0.522000015],"m":0.400000006}},"citrus":{"UPulTUSNtwaSJxl":{"c":[0.910000026,0.898473024,0.218400002],"m":0.600000024},"XrZvzuidKgCcMWr":{"c":[0.879999995,0.871200025,0.351999998],"m":0.200000003,"r":0.550000012},"LpPERdJkupwUXNF":{"c":[1,0.99000001,0.400000006],"m":0.200000003,"r":0.550000012},"MyFKZJwTFMkKJZH":{"c":[1,0.99000001,0.400000006],"m":0.200000003,"r":0.300000012},"CIyTCPGAldnNfGM":{"c":[0.910000026,0.898473024,0.218400002],"m":0.300000012,"r":0.400000006},"KVZSQhfJQHQvYgL":{"c":[0.910000026,0.898473024,0.218400002],"m":0,"r":0.800000012},"RNuqjmcXvvUnMcF":{"c":[0.600000024,0.593400002,0.203999996],"m":0,"r":0.5},"wzVnkwDCLKpZtry":{"c":[0.800000012,0.791002989,0.239999995],"m":0,"r":0.5},"ULqkeDqArmhsrXJ":{"c":[0.910000026,0.898473024,0.218400002],"m":0.600000024},"eQGVTkgZBnOSOIe":{"c":[0.600000024,0.593400002,0.203999996],"m":0,"r":0.5},"KHHvFZfpkvtZonL":{"c":[0.910000026,0.898473024,0.218400002],"m":0.600000024},"rdGooAQcPGBkiCj":{"c":[0.800000012,0.789866984,0.192000002],"m":0.600000024}},"indigo":{"UPulTUSNtwaSJxl":{"c":[0.100000001,0.129933,0.200000003],"m":0.600000024},"XrZvzuidKgCcMWr":{"c":[0.210700005,0.26918,0.430000007],"m":0.200000003,"r":0.550000012},"LpPERdJkupwUXNF":{"c":[0.245000005,0.312999994,0.5],"m":0.200000003,"r":0.550000012},"MyFKZJwTFMkKJZH":{"c":[0.294,0.37560001,0.600000024],"m":0.200000003,"r":0.300000012},"CIyTCPGAldnNfGM":{"c":[0.125,0.162499994,0.25],"m":0.300000012,"r":0.400000006},"KVZSQhfJQHQvYgL":{"c":[0.125,0.153125003,0.25],"m":0,"r":0.800000012},"RNuqjmcXvvUnMcF":{"c":[0.100000001,0.123000003,0.200000003],"m":0,"r":0.5},"wzVnkwDCLKpZtry":{"c":[0.200000003,0.245333001,0.400000006],"m":0,"r":0.5},"ULqkeDqArmhsrXJ":{"c":[0.125,0.162416995,0.25],"m":0.600000024},"eQGVTkgZBnOSOIe":{"c":[0.100000001,0.123000003,0.200000003],"m":0,"r":0.5},"KHHvFZfpkvtZonL":{"c":[0.100000001,0.129999995,0.200000003],"m":0.600000024},"rdGooAQcPGBkiCj":{"c":[0.075000003,0.097499996,0.150000006],"m":0.600000024}}},"pro-14-m1-pro":{"space-gray":{"tSDLlXivleMRxCR":{"c":[0.17409,0.17562,0.18326]},"fXZHzmZfoedzvcI":{"c":[0.17409,0.17562,0.18326]},"XdWWAPhLRVuTERW":{"c":[0.17409,0.17562,0.18326]},"FsdGPAssfSyNQUB":{"c":[0.17409,0.17562,0.18326]},"FXbShvwZWiQKgDq":{"c":[0.18437,0.19238,0.2129]},"NLsqYblHqmvCixz":{"c":[0.17409,0.17562,0.18326]},"DjeTZluxrTiPTEf":{"c":[0.17409,0.17562,0.18326]},"iUAIZmnkmzosIQK":{"c":[0.17409,0.17562,0.18326]}}},"pro-16-m1-pro":{"space-gray":{"lmWQsEjxpsebDlK":{"c":[0.17409,0.17562,0.18326]},"iyDJFXmHelnMTbD":{"c":[0.17409,0.17562,0.18326]},"CRQixVLpahJzhJc":{"c":[0.17409,0.17562,0.18326]},"bsEIHfblEXNcUMs":{"c":[0.17409,0.17562,0.18326]},"LpqXZqhaGCeSzdu":{"c":[0.18437,0.19238,0.2129]},"gMtYExgrEUqPfln":{"c":[0.17409,0.17562,0.18326]},"wjAYtisbflXilXi":{"c":[0.17409,0.17562,0.18326]},"RyKTMHTpkkwQkvB":{"c":[0.17409,0.17562,0.18326]}}}};
let boardOutline = air13M2Outline;
let appliedToMacBook = false;
let macbookSceneHeight = 0;
const MACBOOK_HIDDEN_Y = -1000;
const PRODUCT = {
  width: boardOutline.width * SCENE_UNITS_PER_MM,
  height: boardOutline.height * SCENE_UNITS_PER_MM,
  depth: 3 * SCENE_UNITS_PER_MM,
  alcantaraDepth: 0.4 * SCENE_UNITS_PER_MM,
  paperDepth: 0.14 * SCENE_UNITS_PER_MM,
  totalDepth: 3.54 * SCENE_UNITS_PER_MM,
  bevel: 0.0012,
};
const WHITE = new THREE.Color(0xffffff);
const TARGET = new THREE.Vector3(0, -0.1, 0);
const STUDIO_KEY_DIRECTION = new THREE.Vector3(-3.8, 6.5, -3.2).normalize();
const FIBRE_CAPACITY = 480000;
const ALCANTARA_COLOURS = Object.freeze({
  silver: { label: 'Silver', color: 0xabb0b5, sheen: 0xe4e7ea, fibreSheen: 0xe7e9eb },
  anthracite: { label: 'Anthracite', color: 0x50534f, sheen: 0x858a87, fibreSheen: 0x777d79 },
  pearl: { label: 'Pearl', color: 0xe1d7c8, sheen: 0xfff4e5, fibreSheen: 0xf5e9da },
  sand: { label: 'Sand', color: 0xe8d1ba, sheen: 0xf4dbc5, fibreSheen: 0xebcdB5 },
  burgundy: { label: 'Burgundy', color: 0xa8425d, sheen: 0xd77a96, fibreSheen: 0xc86a87 },
});
const MATERIAL_DEFAULTS = Object.freeze({
  alcantaraColor: 'silver',
  depthEnabled: true,
  depthMicrometers: 80,
  fibresVisible: true,
  fibreShadows: true,
  fibreWidth: 400,
  fibreLength: 40,
  fibreCountPercent: 50,
  brushRadiusMm: 7.6,
  darkeningIntensity: 68,
  whiteningIntensity: 76,
});
const VIEWS = {
  // Every home-state composition uses this same negative-Z side. Only pitch,
  // target and distance change when the deck replaces the standalone panel.
  home: { direction: new THREE.Vector3(0.48, 0.26, -0.84), width: 4.25, height: 3.5, margin: 1.42, label: 'Perspective' },
  front: { direction: new THREE.Vector3(0, 0.1, -1), width: PRODUCT.width, height: PRODUCT.height, margin: 1.4, label: 'Front surface' },
  back: { direction: new THREE.Vector3(0, 0.1, 1), width: PRODUCT.width, height: PRODUCT.height, margin: 1.4, label: 'Back surface' },
  edge: { direction: new THREE.Vector3(1, 0, 0), width: 0.35, height: PRODUCT.height, margin: 1.4, mobileMargin: 1.4, label: 'Edge profile' },
};

// The enclosure is yawed toward the shared home camera during preparation.
// Apply the identical in-plane yaw to the Alcantara so every DXF opening still
// registers with the keyboard and trackpad. Local +Z remains world +Y.
const APPLIED_ALCANTARA_QUATERNION = new THREE.Quaternion()
  .setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
  .multiply(new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    -Math.PI / 2,
  ));

function updateProductDefinition(outline) {
  boardOutline = outline;
  PRODUCT.width = outline.width * SCENE_UNITS_PER_MM;
  PRODUCT.height = outline.height * SCENE_UNITS_PER_MM;
  const widthRatio = PRODUCT.width / 4.6;
  const heightRatio = PRODUCT.height / (215 * SCENE_UNITS_PER_MM);
  VIEWS.home.width = 4.25 * widthRatio;
  VIEWS.home.height = 3.5 * heightRatio;
  [VIEWS.front, VIEWS.back, VIEWS.edge].forEach((view) => {
    view.height = PRODUCT.height;
  });
  VIEWS.front.width = PRODUCT.width;
  VIEWS.back.width = PRODUCT.width;
  if (appliedToMacBook) TARGET.set(0, macbookSceneHeight * 0.36, 0);
  else TARGET.set(0, -0.1 * heightRatio, 0);
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
} catch {
  showFailure('webglError');
  window.__viewer = {
    setLocale: (messages) => {
      viewerMessages = messages;
      showFailure('webglError');
    },
    setReducedMotion: (reduced) => {
      reducedMotion = Boolean(reduced);
    },
  };
}

if (renderer) bootViewer(renderer);

function showFailure(messageKey) {
  loading.classList.remove('done');
  loading.classList.add('failed');
  loadingTitle.textContent = viewerMessages.viewUnavailable;
  loadingDetail.textContent = viewerMessages[messageKey] || viewerMessages.webglError;
  document.getElementById('progress').hidden = true;
  if (loadingPercentage) loadingPercentage.hidden = true;
}

let displayedLoadingProgress = 0;
let targetLoadingProgress = 0;
let loadingProgressFrame = 0;
let lastLoadingProgressTime = 0;

function paintLoadingProgress(value) {
  if (loadingPercentage) loadingPercentage.textContent = `${Math.round(value)}%`;
  const progressBar = document.getElementById('progress');
  if (progressBar) progressBar.style.setProperty('--progress', `${value}%`);
}

function tickLoadingProgress(now) {
  loadingProgressFrame = 0;
  if (loading.classList.contains('done') || loading.classList.contains('failed')) return;
  const dt = lastLoadingProgressTime ? Math.min(0.05, (now - lastLoadingProgressTime) / 1000) : 0.016;
  lastLoadingProgressTime = now;
  const gap = targetLoadingProgress - displayedLoadingProgress;
  if (gap > 0.001) {
    const speed = Math.min(45, Math.max(8, gap * 4));
    displayedLoadingProgress = Math.min(targetLoadingProgress, displayedLoadingProgress + speed * dt);
    if (targetLoadingProgress - displayedLoadingProgress < 0.05) displayedLoadingProgress = targetLoadingProgress;
    paintLoadingProgress(displayedLoadingProgress);
  }
  if (displayedLoadingProgress < targetLoadingProgress) {
    loadingProgressFrame = requestAnimationFrame(tickLoadingProgress);
  }
}

function setLoadingProgress(value) {
  targetLoadingProgress = Math.max(targetLoadingProgress, Math.max(0, Math.min(100, value)));
  if (!loadingProgressFrame && !loading.classList.contains('done') && !loading.classList.contains('failed')) {
    lastLoadingProgressTime = 0;
    loadingProgressFrame = requestAnimationFrame(tickLoadingProgress);
  }
}

function finishLoadingProgress() {
  setLoadingProgress(100);
  return new Promise((resolve) => {
    const startedAt = performance.now();
    function checkDone() {
      if (displayedLoadingProgress >= 99.95 || performance.now() - startedAt > 3000) {
        displayedLoadingProgress = 100;
        paintLoadingProgress(100);
        resolve();
      } else {
        requestAnimationFrame(checkDone);
      }
    }
    checkDone();
  });
}

function bootViewer(rendererInstance) {
  const renderer = rendererInstance;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The studio is static between interactions, so reuse its shadow map instead
  // of drawing millions of fibre triangles again on every camera orbit.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xffffff, 0);
  renderer.domElement.setAttribute('aria-label', viewerMessages.canvasLabel);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.tabIndex = 0;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = null;
  scene.fog = new THREE.Fog(WHITE, 28, 82);

  const camera = new THREE.PerspectiveCamera(33, stage.clientWidth / stage.clientHeight, 0.05, 160);
  let stageOffsetX = 0;
  let stageOffsetTarget = 0;
  let stageOffsetAnimating = false;
  let lastStageWidth = stage.clientWidth;
  let lastFitExpanded = viewerRoot.classList.contains('is-stage-expanded');
  let lastStageHeight = stage.clientHeight;
  applyStageSize(stage.clientWidth, stage.clientHeight, true);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET);
  controls.enableDamping = !captureMode && !reducedMotion;
  controls.dampingFactor = 0.065;
  controls.enablePan = true;
  controls.minDistance = 0.12;
  controls.maxDistance = 36;
  controls.minPolarAngle = 0.04;
  controls.maxPolarAngle = Math.PI - 0.04;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.82;
  controls.enableZoom = false;
  controls.autoRotateSpeed = 0.72;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.3;
  room.dispose();
  pmrem.dispose();

  const studioKey = addStudioLighting(scene);
  const studioKeyDirection = STUDIO_KEY_DIRECTION;
  const studioGround = addStudioGround(scene);
  let groundY = studioGround.groundY;

  const product = new THREE.Group();
  product.name = 'DXF-exact Sololit panel with separable paper sticker';
  // Keep the panel square to the studio axes so the Edge preset is truly side-on.
  product.rotation.x = 0;
  scene.add(product);

  // The supplied MacBook assembly remains geometrically present but far beyond
  // every legal camera position until the Alcantara-only application is chosen.
  const macbookPlacement = new THREE.Group();
  macbookPlacement.name = 'MacBook and applied 0.4 mm Alcantara only';
  macbookPlacement.position.set(0, MACBOOK_HIDDEN_Y, 0);
  scene.add(macbookPlacement);
  const macbookLoader = new GLTFLoader();
  const macbookCache = new Map();
  const resolvedMacbooks = new Map();
  const warmedMacbooks = new Set();
  // One measured enclosure per layout is retained. Finish swatches only change
  // its cached material uniforms; no additional GLB is fetched or parsed.
  const MACBOOK_CACHE_LIMIT = Object.keys(MACBOOK_LAYOUTS).length;
  const macbookWarmupTarget = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: true });
  // Match the visible canvas exactly. Ordinary off-screen targets compile a
  // linear/no-tone-mapping variant, which would still stall the first applied
  // frame even though the same meshes had already been drawn during warm-up.
  macbookWarmupTarget.isXRRenderTarget = true;
  macbookWarmupTarget.texture.colorSpace = THREE.SRGBColorSpace;
  let macbookWarmupScene = null;
  let activeMacbook = null;
  let activeAppliedSticker = null;
  let appliedBusy = false;
  let applicationTransition = null;
  let applicationIntent = null;
  let stageIntent = null;
  let layoutsReady = false;

  let sololitLayer = new THREE.Group();
  sololitLayer.name = 'Sololit board — kraft exterior and photographed inner face';
  let stickerLayer = new THREE.Group();
  stickerLayer.name = 'Paper sticker — DXF liner cuts and Alcantara reverse';
  // This is the single real Alcantara assembly. It is reparented—not cloned—
  // when the sticker moves between the standalone panel and the MacBook.
  let alcantaraLayer = new THREE.Group();
  alcantaraLayer.name = 'Reusable 0.4 mm Alcantara only';
  stickerLayer.add(alcantaraLayer);
  product.add(sololitLayer, stickerLayer);

  let transition = null;
  let customFitZoom = null;
  let currentView = 'home';
  let rotating = false;
  let separated = false;
  let layerProgress = 0;
  let layerTransition = null;
  let fibreCount = 0;
  let fibreSystems = [];
  let alcantaraSurfaces = [];
  let alcantaraSubstrates = [];
  let fibreNormalField = null;
  let lastFibrePoint = null;
  let brushedFibres = 0;
  let fibreInteractionDirty = false;
  let fibreRenderQueued = false;
  let animationStarted = false;
  let uiSuspended = false;
  let sceneDirty = true;
  let stageVisible = true;
  let qualityReduced = false;
  let frameEMA = 1 / 60;
  let frameCount = 0;
  const clock = new THREE.Clock();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const fibreDummy = new THREE.Object3D();
  const materialState = { ...MATERIAL_DEFAULTS };
  const fibreParameterUniforms = {
    fibreWidthScale: { value: 1 },
    fibreLengthScale: { value: 1 },
  };
  const napResponseUniforms = {
    napDarkeningIntensity: { value: 1 },
    napWhiteningIntensity: { value: 1 },
    // The horizontal deck sees a much smaller key-light incidence change than
    // the vertically presented panel. Compensate the physical response, not
    // the albedo, so an applied dark stroke remains clearly legible.
    napDarkeningGain: { value: 1 },
    napWhiteningGain: { value: 1 },
  };
  let pointerStart = null;
  let activeLayoutKey = 'air-13-m2';
  const selectedMacbookFinishes = new Map(
    Object.entries(MACBOOK_LAYOUTS).map(([key, config]) => [key, config.defaultFinish]),
  );
  let macbookFinishButtons = [];
  let renderedFinishLayout = null;
  let lastMacbookFinishSwitchMs = 0;
  const layoutTextureCache = new Map();
  const fibreMaskCache = new Map();
  const panelCache = new Map();
  let lastLayoutSwitchMs = 0;

  function macbookCacheKey(key, finish) {
    // The finish argument remains in the signature for the readiness checks,
    // but all finishes share one canonical, measured enclosure per layout.
    return key;
  }

  function setMacroLighting(enabled, target = TARGET) {
    const shadow = studioKey.shadow;
    const extent = enabled ? 0.82 : 4.5;
    const resolution = enabled ? ((qualityReduced || captureMode) ? 2048 : 4096) : (qualityReduced ? 1024 : 2048);
    studioKey.target.position.copy(target);
    studioKey.position.copy(target).addScaledVector(studioKeyDirection, enabled ? 8 : 10);
    shadow.camera.left = -extent;
    shadow.camera.right = extent;
    shadow.camera.top = extent;
    shadow.camera.bottom = -extent;
    shadow.camera.near = 0.25;
    shadow.camera.far = 18;
    shadow.camera.updateProjectionMatrix();
    studioKey.target.updateMatrixWorld();
    if (shadow.mapSize.x !== resolution) {
      shadow.mapSize.set(resolution, resolution);
      if (shadow.map) {
        shadow.map.dispose();
        shadow.map = null;
      }
    }
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
  }

  function updateStudioGround() {
    groundY = appliedToMacBook ? 0 : -PRODUCT.height / 2 - 0.02;
    studioGround.ground.position.y = groundY;
    studioGround.shadowPlane.position.y = groundY + 0.001;
    studioGround.contact.position.y = groundY + 0.002;
    studioGround.contact.scale.x = PRODUCT.width / 4.6;
    studioGround.contact.scale.z = appliedToMacBook ? PRODUCT.height / 1.5 * 0.9 : 1;
  }

  function stageCardOffsetX() {
    const card = document.getElementById('control-card');
    if (!card || getComputedStyle(card).position !== 'absolute') return 0;
    const cardRect = card.getBoundingClientRect();
    if (!cardRect.width) return 0;
    const stageRect = stage.getBoundingClientRect();
    return Math.max(0, (stageRect.right - cardRect.left + 40) / 2);
  }

  function updateStageProjection(width, height) {
    camera.aspect = width / height;
    if (stageOffsetX > 0.05) camera.setViewOffset(width, height, stageOffsetX, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function applyStageSize(width, height, immediateOffset = false) {
    const sizeChanged = width !== lastStageWidth || height !== lastStageHeight;
    lastStageWidth = width;
    lastStageHeight = height;
    stageOffsetTarget = stageCardOffsetX();
    if (immediateOffset || reducedMotion || captureMode) {
      stageOffsetX = stageOffsetTarget;
      stageOffsetAnimating = false;
    } else if (Math.abs(stageOffsetTarget - stageOffsetX) >= 0.1) {
      stageOffsetAnimating = true;
    }
    updateStageProjection(width, height);
    if (sizeChanged) renderer.setSize(width, height);
  }

  function viewDistance(view) {
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const availableWidth = Math.max(1, stage.clientWidth - stageOffsetX * 2);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * (availableWidth / Math.max(1, stage.clientHeight)));
    const spread = separated && !appliedToMacBook ? 1 : 0;
    const width = view.width + spread * 1.45;
    const height = view.height + spread * 0.9;
    const verticalDistance = height / (2 * Math.tan(verticalFov / 2));
    const horizontalDistance = width / (2 * Math.tan(horizontalFov / 2));
    const responsiveMargin = availableWidth < 560 ? (view.mobileMargin ?? 1.35) : view.margin;
    const distance = Math.max(verticalDistance, horizontalDistance) * responsiveMargin;
    const expandedScale = viewerRoot.classList.contains('is-stage-expanded') ? 1 / 1.3 : 1;
    return (appliedToMacBook && view === VIEWS.home ? distance * 1.3 : distance) * expandedScale;
  }

  function positionForView(name) {
    const view = VIEWS[name] || VIEWS.home;
    const direction = view.direction.clone();
    // Never cross to the opposite azimuth during Apply or Remove. A modest
    // pitch change reveals the horizontal deck without reversing screen-left
    // and screen-right or exposing the wrong Sololit face.
    if (name === 'home' && appliedToMacBook) direction.y = 0.42;
    direction.normalize();
    const nearEdgeAllowance = name === 'edge' ? PRODUCT.width * 0.5 * Math.abs(direction.x) : 0;
    return direction.multiplyScalar(viewDistance(view) + nearEdgeAllowance).add(TARGET);
  }

  function updateStatus() {
    if (applicationTransition) statusLabel.textContent = applicationTransition.destination ? viewerMessages.applying : viewerMessages.removing;
    else if (appliedBusy && applicationIntent !== null) statusLabel.textContent = applicationIntent ? viewerMessages.applying : viewerMessages.removing;
    else if (appliedBusy && stageIntent === 'separated') statusLabel.textContent = viewerMessages.separating;
    else if (appliedBusy && stageIntent === 'assembled') statusLabel.textContent = viewerMessages.assembling;
    else if (rotating) statusLabel.textContent = viewerMessages.autoRotation;
    else if (appliedToMacBook) statusLabel.textContent = viewerMessages.applied;
    else if (separated) statusLabel.textContent = viewerMessages.layersSeparated;
    else statusLabel.textContent = currentView ? VIEWS[currentView].label : viewerMessages.freeOrbit;
  }

  function updateActiveView(name) {
    viewButtons.forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    updateStatus();
  }

  function setRotating(value, renderNow = true) {
    rotating = Boolean(value) && !reducedMotion;
    controls.autoRotate = rotating && !captureMode;
    rotateButton.setAttribute('aria-pressed', String(rotating));
    rotateButton.setAttribute('aria-label', rotating ? viewerMessages.rotateStop : viewerMessages.rotateStart);
    rotateButton.title = rotating ? viewerMessages.rotateStop : viewerMessages.rotateTitle;
    if (rotating) {
      transition = null;
      updateActiveView(null);
    }
    updateStatus();
    if (captureMode && renderNow) render();
  }

  function applyLayerSeparation(progress, rotationScale = 1) {
    const phase = (start, end) => {
      const t = THREE.MathUtils.clamp((progress - start) / (end - start), 0, 1);
      return t * t * (3 - 2 * t);
    };
    // Collision-free sequence: pull straight out, rotate in clear space,
    // then move both layers into their exploded positions. Reversing the
    // progress uses the same safe path during reassembly.
    const clearance = phase(0, 0.34);
    const turn = phase(0.3, 0.82);
    const placement = phase(0.56, 1);
    const returnDepth = phase(0.78, 1);
    sololitLayer.position.set(-0.42 * placement, 0.04 * placement, 0.24 * placement);
    stickerLayer.position.set(
      0.72 * placement,
      0.52 * placement,
      -3.0 * clearance + 2.12 * returnDepth,
    );
    stickerLayer.rotation.set(0, Math.PI * turn * rotationScale, 0);
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
    stickerLayer.traverse((object) => {
      if (object.isInstancedMesh) object.visible = materialState.fibresVisible && progress > 0.015;
    });
  }

  function writeFibreTransform(system, index) {
    const bendX = system.bendX[index];
    const bendY = system.bendY[index];
    const amount = Math.hypot(bendX, bendY);
    fibreDummy.position.set(system.x[index], system.y[index], system.z[index]);
    fibreDummy.rotation.set(
      system.rx[index] - bendY * 0.18,
      system.ry[index] + bendX * 0.18,
      system.rz[index],
    );
    fibreDummy.scale.set(
      system.width[index],
      system.width[index],
      system.height[index] * (1 - Math.min(amount, 1) * 0.1),
    );
    fibreDummy.updateMatrix();
    system.mesh.setMatrixAt(index, fibreDummy.matrix);
    system.bendAttribute.setXY(index, bendX, bendY);
  }

  function setMaterialPanel(open, returnFocus = false) {
    materialPanel.hidden = !open;
    materialSettingsButton.setAttribute('aria-expanded', String(open));
    materialSettingsButton.setAttribute('aria-label', open ? 'Close material settings' : 'Open material settings');
    materialSettingsButton.title = open ? 'Close material settings' : 'Material settings';
    if (open) closeMaterialButton.focus({ preventScroll: true });
    else if (returnFocus) materialSettingsButton.focus({ preventScroll: true });
  }

  function activeFibreCount() {
    return fibreSystems.reduce((total, system) => total + system.mesh.count, 0);
  }

  function applyAlcantaraColour() {
    if (!ALCANTARA_COLOURS[materialState.alcantaraColor]) materialState.alcantaraColor = 'silver';
    const preset = ALCANTARA_COLOURS[materialState.alcantaraColor];
    const source = new THREE.Color(ALCANTARA_COLOURS.silver.color);
    const target = new THREE.Color(preset.color);
    const tint = new THREE.Color().setRGB(
      target.r / source.r,
      target.g / source.g,
      target.b / source.b,
    );
    alcantaraSurfaces.forEach((surface) => {
      surface.material.color.copy(tint);
      surface.material.sheenColor.set(preset.sheen);
    });
    const fibreMaterial = fibreSystems[0]?.mesh.material;
    if (fibreMaterial) {
      fibreMaterial.color.copy(tint);
      fibreMaterial.sheenColor.set(preset.fibreSheen);
    }
    alcantaraSubstrates.forEach((substrate) => {
      const [capMaterial, edgeMaterial] = substrate.material;
      capMaterial.color.copy(target).multiplyScalar(0.7);
      edgeMaterial.color.copy(target).multiplyScalar(0.45);
    });
  }

  function depthScaleInSceneUnits() {
    if (!materialState.depthEnabled) return 0;
    return materialState.depthMicrometers * 0.001 * SCENE_UNITS_PER_MM;
  }

  function applyMaterialSettings(renderNow = true) {
    applyAlcantaraColour();
    fibreParameterUniforms.fibreWidthScale.value = materialState.fibreWidth / 100;
    fibreParameterUniforms.fibreLengthScale.value = materialState.fibreLength / 100;
    napResponseUniforms.napDarkeningIntensity.value = materialState.darkeningIntensity / 100;
    napResponseUniforms.napWhiteningIntensity.value = materialState.whiteningIntensity / 100;
    napResponseUniforms.napDarkeningGain.value = appliedToMacBook ? 3.2 : 1;
    napResponseUniforms.napWhiteningGain.value = appliedToMacBook ? 1.25 : 1;
    fibreSystems.forEach((system) => {
      system.mesh.count = Math.max(1, Math.round(system.count * materialState.fibreCountPercent / 100));
      system.mesh.visible = materialState.fibresVisible && layerProgress > 0.015;
      system.mesh.castShadow = materialState.fibreShadows;
      system.mesh.receiveShadow = materialState.fibreShadows;
    });
    const depth = depthScaleInSceneUnits();
    alcantaraSurfaces.forEach((surface) => {
      surface.material.displacementScale = depth;
      // The same physical amplitude drives sub-vertex grain. At the default
      // 80 µm this preserves the previous 0.00028 bump response; disabling
      // depth now removes both geometric relief and its matching fine shading.
      surface.material.bumpScale = depth * 0.23;
      // Lift the sampled relief above the substrate while keeping its lowest
      // point—and therefore the fibre roots—on the original backing plane.
      surface.material.displacementBias = -depth / 2;
      surface.position.z = surface.userData.baseZ + depth / 2;
    });
    if (appliedToMacBook) syncAppliedSticker(activeAppliedSticker);
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
    if (renderNow && captureMode) render();
  }

  function syncMaterialControls() {
    const selectedColour = ALCANTARA_COLOURS[materialState.alcantaraColor] || ALCANTARA_COLOURS.silver;
    const colourValue = document.getElementById('colour-value'); if (colourValue) colourValue.textContent = viewerMessages.colours[materialState.alcantaraColor] || selectedColour.label;
    colourButtons().forEach((button) => {
      const selected = button.dataset.alcantaraColour === materialState.alcantaraColor;
      button.setAttribute('aria-checked', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    document.getElementById('depth-enabled').checked = materialState.depthEnabled;
    document.getElementById('depth-strength').value = String(materialState.depthMicrometers);
    document.getElementById('depth-strength').disabled = !materialState.depthEnabled;
    document.getElementById('depth-value').textContent = materialState.depthEnabled ? `${materialState.depthMicrometers} µm` : viewerMessages.off;
    document.getElementById('fibres-visible').checked = materialState.fibresVisible;
    document.getElementById('fibre-shadows').checked = materialState.fibreShadows;
    document.getElementById('fibre-width').value = String(materialState.fibreWidth);
    document.getElementById('fibre-width-value').textContent = `${materialState.fibreWidth}%`;
    document.getElementById('fibre-length').value = String(materialState.fibreLength);
    document.getElementById('fibre-length-value').textContent = `${materialState.fibreLength}%`;
    document.getElementById('fibre-count').value = String(materialState.fibreCountPercent);
    const displayedCount = fibreCount ? activeFibreCount() : Math.round(FIBRE_CAPACITY * materialState.fibreCountPercent / 100);
    document.getElementById('fibre-count-value').textContent = displayedCount.toLocaleString(viewerMessages.locale);
    document.getElementById('brush-radius').value = String(materialState.brushRadiusMm);
    document.getElementById('brush-radius-value').textContent = `${materialState.brushRadiusMm.toFixed(1)} mm`;
    document.getElementById('darkening-intensity').value = String(materialState.darkeningIntensity);
    document.getElementById('darkening-intensity-value').textContent = `${materialState.darkeningIntensity}%`;
    document.getElementById('whitening-intensity').value = String(materialState.whiteningIntensity);
    document.getElementById('whitening-intensity-value').textContent = `${materialState.whiteningIntensity}%`;
  }

  function resetFibres(renderNow = true) {
    lastFibrePoint = null;
    if (!fibreInteractionDirty) {
      brushedFibres = 0;
      return;
    }
    fibreInteractionDirty = false;
    brushedFibres = 0;
    if (fibreNormalField) fibreNormalField.reset();
    fibreSystems.forEach((system) => {
      let changed = false;
      for (let index = 0; index < system.count; index += 1) {
        if (Math.abs(system.bendX[index]) + Math.abs(system.bendY[index]) < 0.00001) continue;
        system.bendX[index] = 0;
        system.bendY[index] = 0;
        writeFibreTransform(system, index);
        changed = true;
      }
      if (changed) {
        system.mesh.instanceMatrix.needsUpdate = true;
        system.bendAttribute.needsUpdate = true;
      }
    });
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
    if (captureMode && renderNow) render();
  }

  function brushFibres(event) {
    if (appliedBusy) return false;
    const appliedInteraction = appliedToMacBook && activeAppliedSticker && !appliedBusy;
    const standaloneInteraction = !appliedToMacBook && separated && layerProgress >= 0.985;
    if ((!appliedInteraction && !standaloneInteraction) || event.pointerType !== 'mouse') return false;
    const surfaces = appliedInteraction
      ? activeAppliedSticker.userData.surfaceLinks.map(([, surface]) => surface)
      : alcantaraSurfaces;
    if (surfaces.length === 0) return false;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    // Applied-mode hit testing is restricted to the two possible Alcantara
    // pieces. The MacBook itself never becomes a drawing or separation target.
    const hit = raycaster.intersectObjects(surfaces, false)[0];
    if (!hit) {
      lastFibrePoint = null;
      return false;
    }
    const interactionRoot = appliedInteraction ? activeAppliedSticker : stickerLayer;
    interactionRoot.updateWorldMatrix(true, false);
    const local = interactionRoot.worldToLocal(hit.point.clone());
    const current = { x: local.x, y: local.y };
    if (!lastFibrePoint) {
      lastFibrePoint = current;
      return true;
    }
    const previous = lastFibrePoint;
    lastFibrePoint = current;
    const segmentX = current.x - previous.x;
    const segmentY = current.y - previous.y;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;
    if (lengthSquared < 0.000002 || lengthSquared > 0.45) return true;
    const length = Math.sqrt(lengthSquared);
    const directionX = segmentX / length;
    const directionY = segmentY / length;
    const radius = materialState.brushRadiusMm * SCENE_UNITS_PER_MM;
    if (fibreNormalField) {
      fibreNormalField.stroke(previous, current, directionX, directionY, radius);
      fibreInteractionDirty = true;
    }
    const radiusSquared = radius * radius;

    fibreSystems.forEach((system) => {
      if (!materialState.fibresVisible) return;
      if (Math.max(previous.x, current.x) + radius < system.minX
        || Math.min(previous.x, current.x) - radius > system.maxX
        || Math.max(previous.y, current.y) + radius < system.minY
        || Math.min(previous.y, current.y) - radius > system.maxY) return;
      let changed = false;
      for (let index = 0; index < system.mesh.count; index += 1) {
        const x = system.x[index];
        const y = system.y[index];
        const t = THREE.MathUtils.clamp(((x - previous.x) * segmentX + (y - previous.y) * segmentY) / lengthSquared, 0, 1);
        const dx = x - (previous.x + segmentX * t);
        const dy = y - (previous.y + segmentY * t);
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared > radiusSquared) continue;
        const radial = 1 - Math.sqrt(distanceSquared) / radius;
        const falloff = radial * radial * (3 - 2 * radial);
        const oldAmount = Math.hypot(system.bendX[index], system.bendY[index]);
        const blend = falloff * 0.84;
        system.bendX[index] = THREE.MathUtils.lerp(system.bendX[index], directionX, blend);
        system.bendY[index] = THREE.MathUtils.lerp(system.bendY[index], directionY, blend);
        if (oldAmount < 0.02 && Math.hypot(system.bendX[index], system.bendY[index]) >= 0.02) brushedFibres += 1;
        writeFibreTransform(system, index);
        changed = true;
      }
      if (changed) {
        system.mesh.instanceMatrix.needsUpdate = true;
        system.bendAttribute.needsUpdate = true;
      }
    });
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
    if (captureMode && !fibreRenderQueued) {
      fibreRenderQueued = true;
      requestAnimationFrame(() => {
        fibreRenderQueued = false;
        render();
      });
    }
    return true;
  }

  function setSeparated(value, immediate = false, moveCamera = true, rotationScale = 1) {
    if (appliedToMacBook) return false;
    separated = Boolean(value);
    lastFibrePoint = null;
    if (!separated) resetFibres();
    if (hintText) hintText.textContent = separated
      ? viewerMessages.hintSeparated
      : viewerMessages.hintAssembled;
    const destination = separated ? 1 : 0;
    const distance = Math.abs(destination - layerProgress);
    layerTransition?.resolve?.(false);
    syncModeControls();
    if (moveCamera) goToView(currentView || 'home', immediate);
    if (immediate || captureMode || reducedMotion || distance < 0.0001) {
      layerTransition = null;
      layerProgress = destination;
      applyLayerSeparation(layerProgress, rotationScale);
      syncModeControls();
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      layerTransition = {
        from: layerProgress,
        to: destination,
        lastFrame: performance.now(),
        elapsed: 0,
        duration: Math.max(180, 1150 * distance),
        rotationScale,
        resolve,
      };
    });
  }

  function goToView(name, immediate = false) {
    viewerRoot.classList.remove('macro-view');
    setMacroLighting(false);
    if (!VIEWS[name]) name = 'home';
    setRotating(false, false);
    currentView = name;
    const end = positionForView(name);
    updateActiveView(name);
    if (immediate || captureMode || reducedMotion) {
      transition = null;
      camera.position.copy(end);
      controls.target.copy(TARGET);
      controls.update();
      render();
      return;
    }
    transition = {
      from: camera.position.clone(),
      to: end,
      targetFrom: controls.target.clone(),
      targetTo: TARGET.clone(),
      start: performance.now(),
      duration: 680,
    };
  }

  function focusFibres(immediate = false) {
    if (appliedBusy) return false;
    let target;
    let cameraDirection;
    if (appliedToMacBook) {
      const surface = activeAppliedSticker?.userData.surfaceLinks[0]?.[1];
      if (!surface) return false;
      // A palmrest point clear of the keyboard and trackpad openings. The
      // applied surface's world +Y normal determines the close-up direction.
      target = new THREE.Vector3(PRODUCT.width * 0.29, -PRODUCT.height * 0.26, 0);
      surface.localToWorld(target);
      cameraDirection = new THREE.Vector3(0.1, 1, 0.25);
    } else {
      if (!separated) setSeparated(true, immediate);
      target = new THREE.Vector3(PRODUCT.width * (1.45 / 4.6), -PRODUCT.height * (1.0 / (215 * SCENE_UNITS_PER_MM)), PRODUCT.totalDepth / 2 - PRODUCT.depth)
        .applyEuler(new THREE.Euler(0, Math.PI, 0))
        .add(new THREE.Vector3(0.72, 0.52, -0.88));
      product.localToWorld(target);
      cameraDirection = new THREE.Vector3(0.14, 0.08, -1);
    }
    viewerRoot.classList.add('macro-view');
    setRotating(false, false);
    currentView = null;
    updateActiveView(null);
    statusLabel.textContent = viewerMessages.microfibres;
    setMacroLighting(true, target);
    const end = target.clone().add(cameraDirection.normalize().multiplyScalar(0.85));
    if (immediate || captureMode || reducedMotion) {
      transition = null;
      camera.position.copy(end);
      controls.target.copy(target);
      controls.update();
      render();
      return true;
    }
    transition = {
      from: camera.position.clone(),
      to: end,
      targetFrom: controls.target.clone(),
      targetTo: target,
      start: performance.now(),
      duration: 900,
    };
    return true;
  }

  function zoom(factor) {
    transition = null;
    customFitZoom = null;
    const offset = camera.position.clone().sub(controls.target);
    const distance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
    const end = offset.normalize().multiplyScalar(distance).add(controls.target);
    currentView = null;
    updateActiveView(null);
    camera.position.copy(end);
    controls.update();
    render();
  }

  function render() {
    renderer.render(scene, camera);
    sceneDirty = false;
  }

  function animate() {
    const dt = Math.min(clock.getDelta(), 0.08);
    // Checkout routes and off-screen viewer positions keep the configured scene
    // alive without spending GPU time on an invisible canvas.
    if (uiSuspended || !stageVisible) return;
    frameEMA = frameEMA * 0.96 + dt * 0.04;
    frameCount += 1;

    updateApplicationTransition();

    if (layerTransition) {
      const now = performance.now();
      // As with the MacBook hand-off, do not skip the whole separation after
      // a long GPU frame or a paused tab. A bounded delta keeps the physical
      // pull-clear/turn/placement sequence observable before Apply continues.
      layerTransition.elapsed += Math.min(
        Math.max(now - layerTransition.lastFrame, 0),
        layerTransition.duration / 3,
      );
      layerTransition.lastFrame = now;
      const raw = Math.min(layerTransition.elapsed / layerTransition.duration, 1);
      const eased = raw * raw * (3 - 2 * raw);
      layerProgress = THREE.MathUtils.lerp(layerTransition.from, layerTransition.to, eased);
      applyLayerSeparation(layerProgress, layerTransition.rotationScale);
      if (raw >= 1) {
        const complete = layerTransition.resolve;
        layerTransition = null;
        complete?.(true);
      }
    }

    if (transition) {
      sceneDirty = true;
      const raw = Math.min((performance.now() - transition.start) / transition.duration, 1);
      const eased = 1 - Math.pow(1 - raw, 3);
      camera.position.lerpVectors(transition.from, transition.to, eased);
      if (transition.targetFrom) controls.target.lerpVectors(transition.targetFrom, transition.targetTo, eased);
      if (raw >= 1) transition = null;
    }

    if (stageOffsetAnimating) {
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
      stageOffsetX = THREE.MathUtils.lerp(stageOffsetX, stageOffsetTarget, alpha);
      if (!transition && currentView) {
        const viewVector = camera.position.clone().sub(controls.target);
        const currentDistance = viewVector.length();
        if (currentDistance > 1e-4) {
          const framingDistance = positionForView(currentView).distanceTo(TARGET);
          const nextDistance = THREE.MathUtils.lerp(currentDistance, framingDistance, alpha);
          camera.position.copy(controls.target).addScaledVector(viewVector.normalize(), nextDistance);
        }
      }
      if (Math.abs(stageOffsetTarget - stageOffsetX) < 0.1) {
        stageOffsetX = stageOffsetTarget;
        stageOffsetAnimating = false;
      }
      updateStageProjection(lastStageWidth, lastStageHeight);
      sceneDirty = true;
    }

    if (customFitZoom && !transition) {
      sceneDirty = true;
      const raw = Math.min((performance.now() - customFitZoom.start) / customFitZoom.duration, 1);
      const eased = 1 - Math.pow(1 - raw, 3);
      const distance = THREE.MathUtils.lerp(customFitZoom.fromDistance, customFitZoom.toDistance, eased);
      const viewVector = camera.position.clone().sub(controls.target);
      if (viewVector.lengthSq() > 1e-8) {
        camera.position.copy(controls.target).addScaledVector(viewVector.normalize(), distance);
      }
      if (raw >= 1) customFitZoom = null;
    } else if (transition) {
      customFitZoom = null;
    }

    controls.update(dt);
    if (sceneDirty) render();

    if (!qualityReduced && frameCount > 180 && frameEMA > 0.028) {
      qualityReduced = true;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.1));
      renderer.setSize(stage.clientWidth, stage.clientHeight);
      const key = scene.getObjectByName('Studio key');
      if (key) {
        const resolution = viewerRoot.classList.contains('macro-view') ? 2048 : 1024;
        key.shadow.mapSize.set(resolution, resolution);
        if (key.shadow.map) {
          key.shadow.map.dispose();
          key.shadow.map = null;
        }
      }
      renderer.shadowMap.needsUpdate = true;
      sceneDirty = true;
    }
  }

  function startAnimation() {
    if (captureMode || animationStarted) return;
    animationStarted = true;
    clock.start();
    renderer.setAnimationLoop(animate);
  }

  async function buildPanel(frontTexture, linerTexture, alcantaraTexture, alcantaraHeightTexture, alcantaraRoughnessTexture, sololitInnerTexture, sololitLaserHeightTexture, fibreMask) {
    const coreShape = createDxfShape();
    const stickerShapes = createDxfStickerShapes();
    const boardFront = PRODUCT.totalDepth / 2;
    const boardBack = boardFront - PRODUCT.depth;
    const alcantaraBack = boardBack - PRODUCT.alcantaraDepth;
    const paperBack = alcantaraBack - PRODUCT.paperDepth;
    const boardCenter = (boardFront + boardBack) / 2;
    const coreDepth = PRODUCT.depth - PRODUCT.bevel * 2;
    const core = new THREE.Mesh(
      new THREE.ExtrudeGeometry(coreShape, {
        depth: coreDepth,
        bevelEnabled: true,
        bevelSegments: 4,
        bevelSize: PRODUCT.bevel,
        bevelThickness: PRODUCT.bevel,
        curveSegments: 18,
        steps: 1,
      }).translate(0, 0, -coreDepth / 2),
      [
        new THREE.MeshStandardMaterial({ color: 0x4b3d30, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
        new THREE.MeshStandardMaterial({ color: 0x382e25, roughness: 0.78, metalness: 0.01 }),
      ],
    );
    core.name = 'DXF-exact 3 mm Sololit board with stepped edge recesses';
    core.position.z = boardCenter;
    core.castShadow = true;
    core.receiveShadow = true;
    sololitLayer.add(core);

    function addSheet(name, thickness, centerZ, capColor, edgeColor, roughness, parent = stickerLayer) {
      const bevel = Math.min(0.00012, thickness / 8);
      const sheetDepth = thickness - bevel * 2;
      const capMaterial = new THREE.MeshStandardMaterial({ color: capColor, roughness, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
      const edgeMaterial = new THREE.MeshStandardMaterial({ color: edgeColor, roughness: Math.min(1, roughness + 0.02) });
      return stickerShapes.map((shape, index) => {
        const sheet = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shape, {
            depth: sheetDepth,
            bevelEnabled: true,
            bevelSegments: 2,
            bevelSize: bevel,
            bevelThickness: bevel,
            curveSegments: 18,
            steps: 1,
          }).translate(0, 0, -sheetDepth / 2),
          [capMaterial, edgeMaterial],
        );
        sheet.name = `${name} — DXF piece ${index + 1}`;
        sheet.position.z = centerZ;
        sheet.castShadow = true;
        sheet.receiveShadow = true;
        parent.add(sheet);
        return sheet;
      });
    }

    alcantaraSubstrates = addSheet('0.4 mm Alcantara-imitation fabric layer', PRODUCT.alcantaraDepth, (boardBack + alcantaraBack) / 2, 0x92979d, 0x777d84, 0.93, alcantaraLayer);
    addSheet('0.14 mm gridded backing paper covering the adhesive', PRODUCT.paperDepth, (alcantaraBack + paperBack) / 2, 0xe9e7e2, 0xd8d5cf, 0.9, stickerLayer);

    [frontTexture, linerTexture, alcantaraTexture, sololitInnerTexture].forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    });
    [alcantaraHeightTexture, alcantaraRoughnessTexture, sololitLaserHeightTexture].forEach((texture) => {
      texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    });
    [alcantaraTexture, alcantaraHeightTexture, alcantaraRoughnessTexture].forEach((texture) => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(5, 5);
    });

    const faceGeometry = createFaceGeometry(coreShape, PRODUCT.width, PRODUCT.height);
    const stickerFaceGeometries = stickerShapes.map((shape) => createFaceGeometry(shape, PRODUCT.width, PRODUCT.height));
    const alcantaraFaceGeometries = stickerShapes.map((shape) => createFaceGeometry(shape, PRODUCT.width, PRODUCT.height, true));
    const surfaceOffset = 0.0006;
    const front = new THREE.Mesh(faceGeometry, new THREE.MeshPhysicalMaterial({
      map: frontTexture,
      bumpMap: frontTexture,
      bumpScale: 0.0032,
      roughness: 0.86,
      clearcoat: 0.02,
      clearcoatRoughness: 0.9,
    }));
    front.name = 'Clean kraft face — shared unmarked fibre texture';
    front.position.z = boardFront + surfaceOffset;
    front.receiveShadow = false;
    sololitLayer.add(front);

    const sololitInner = new THREE.Mesh(faceGeometry.clone(), new THREE.MeshPhysicalMaterial({
      map: sololitInnerTexture,
      bumpMap: sololitLaserHeightTexture,
      bumpScale: 0.0032,
      roughness: 0.91,
      clearcoat: 0.01,
      clearcoatRoughness: 0.96,
    }));
    sololitInner.name = 'Sololit reverse with DXF CO2-laser burned outlines';
    sololitInner.rotation.y = Math.PI;
    sololitInner.position.z = boardBack - surfaceOffset;
    sololitInner.receiveShadow = false;
    sololitLayer.add(sololitInner);

    fibreNormalField = createFibreNormalField();
    const alcantaraMaterial = new THREE.MeshPhysicalMaterial({
      map: alcantaraTexture,
      bumpMap: alcantaraHeightTexture,
      bumpScale: 0.00028,
      displacementMap: alcantaraHeightTexture,
      displacementScale: 0,
      displacementBias: 0,
      normalMap: fibreNormalField.texture,
      normalScale: new THREE.Vector2(1, 1),
      roughness: 0.98,
      roughnessMap: alcantaraRoughnessTexture,
      sheen: 1.0,
      sheenColor: new THREE.Color(0xe4e7ea),
      sheenRoughness: 0.64,
      envMapIntensity: 0.22,
      specularIntensity: 0.18,
    });
    // Three.js normally chooses either a tangent normal map or a bump map.
    // Apply the photographic height after the shared physical nap direction so
    // the microscopic grain remains present without freezing the brush response.
    alcantaraMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.napKeyDirection = { value: STUDIO_KEY_DIRECTION };
      shader.uniforms.napDarkeningIntensity = napResponseUniforms.napDarkeningIntensity;
      shader.uniforms.napWhiteningIntensity = napResponseUniforms.napWhiteningIntensity;
      shader.uniforms.napDarkeningGain = napResponseUniforms.napDarkeningGain;
      shader.uniforms.napWhiteningGain = napResponseUniforms.napWhiteningGain;
      shader.fragmentShader = `
        uniform vec3 napKeyDirection;
        uniform float napDarkeningIntensity;
        uniform float napWhiteningIntensity;
        uniform float napDarkeningGain;
        uniform float napWhiteningGain;
        vec3 napRestNormal;
        vec3 napBrushedNormal;
        vec3 napPureBrushedNormal;
        vec3 napUnperturbedNormal;
        float napResponseIntensity;
        ${shader.fragmentShader}
      `;
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        // Preserve the clean, photographically grained normal as the reference.
        // Only the cursor-driven under-pile change is scaled by the two controls.
        #ifdef USE_BUMPMAP
          napRestNormal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
        #else
          napRestNormal = normal;
        #endif
        napUnperturbedNormal = normalize(nonPerturbedNormal);
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // At this point the normal contains the cursor field but not the
        // additional photographic bump. Use it for a coherent response sign.
        napPureBrushedNormal = normalize(normal);
        #if defined( USE_NORMALMAP_TANGENTSPACE ) && defined( USE_BUMPMAP )
          normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
        #endif
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', `
        vec3 napKeyView = normalize((viewMatrix * vec4(napKeyDirection, 0.0)).xyz);
        napBrushedNormal = normalize(normal);
        float napRestKey = saturate(dot(napUnperturbedNormal, napKeyView));
        float napBrushedKey = saturate(dot(napPureBrushedNormal, napKeyView));
        float napResponseDelta = napBrushedKey - napRestKey;
        float napNormalResponseIntensity = napResponseDelta < 0.0 ? napDarkeningIntensity : napWhiteningIntensity;
        napResponseIntensity = napResponseDelta < 0.0
          ? napDarkeningIntensity * napDarkeningGain
          : napWhiteningIntensity * napWhiteningGain;
        // Keep the tuned normal/sheen response independent from the extra
        // directional irradiance gain; otherwise both directions can darken.
        normal = normalize(napRestNormal + (napBrushedNormal - napRestNormal) * min(napNormalResponseIntensity, 1.0));
        #include <lights_fragment_begin>
      `);
      const napPhysicalLighting = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
        `
        float napRestDot = saturate(dot(normalize(napRestNormal), directLight.direction));
        float napDirectionalDelta = dot(napPureBrushedNormal, directLight.direction)
          - dot(napUnperturbedNormal, directLight.direction);
        float dotNL = saturate(napRestDot + napDirectionalDelta * napResponseIntensity);
        `,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_physical_pars_fragment>',
        napPhysicalLighting,
      );
    };
    alcantaraMaterial.customProgramCacheKey = () => 'silver-alcantara-independent-nap-response-v6';
    alcantaraSurfaces = alcantaraFaceGeometries.map((geometry, index) => {
      const alcantara = new THREE.Mesh(geometry, alcantaraMaterial);
      alcantara.name = `Alcantara with photographic depth-map displacement — DXF piece ${index + 1}`;
      alcantara.userData.baseZ = boardBack + surfaceOffset;
      alcantara.position.z = alcantara.userData.baseZ;
      alcantara.receiveShadow = true;
      alcantaraLayer.add(alcantara);
      return alcantara;
    });

    const backMaterial = new THREE.MeshPhysicalMaterial({
      map: linerTexture,
      bumpMap: linerTexture,
      bumpScale: 0.0025,
      roughness: 0.9,
      clearcoat: 0.015,
      clearcoatRoughness: 0.95,
    });
    stickerFaceGeometries.forEach((geometry, index) => {
      const back = new THREE.Mesh(geometry, backMaterial);
      back.name = `Photo-matched adhesive liner — DXF piece ${index + 1}`;
      back.rotation.y = Math.PI;
      back.position.z = paperBack - surfaceOffset;
      back.receiveShadow = false;
      stickerLayer.add(back);
    });

    const fibreResult = await createAlcantaraFibres(alcantaraLayer, boardBack + surfaceOffset + 0.00012, alcantaraTexture, fibreParameterUniforms, napResponseUniforms, fibreMask);
    fibreCount = fibreResult.count;
    fibreSystems = fibreResult.systems;

    const plyPoints = coreShape.getPoints(180);
    [-0.22, 0.22].forEach((fraction, index) => {
      const z = boardCenter + PRODUCT.depth * fraction;
      const lineGeometry = new THREE.BufferGeometry().setFromPoints(plyPoints.map((point) => new THREE.Vector3(point.x, point.y, z)));
      const ply = new THREE.LineLoop(lineGeometry, new THREE.LineBasicMaterial({
        color: index ? 0x6e5c48 : 0x8b765c,
        transparent: true,
        opacity: 0.26,
      }));
      ply.name = 'Subtle fibreboard ply line';
      sololitLayer.add(ply);
    });

    const bounds = new THREE.Box3().setFromObject(sololitLayer);
    const standaloneGroundY = -PRODUCT.height / 2 - 0.02;
    product.position.y = bounds.min.y < standaloneGroundY ? standaloneGroundY - bounds.min.y + 0.012 : 0;
    applyMaterialSettings(false);
    syncMaterialControls();
  }

  async function buildLayoutPanel(key, textures, fibreMask) {
    const previous = {
      activeLayoutKey,
      sololitLayer,
      stickerLayer,
      alcantaraLayer,
      fibreSystems,
      fibreCount,
      alcantaraSurfaces,
      alcantaraSubstrates,
      fibreNormalField,
    };
    const previousLayerProgress = layerProgress;
    updateProductDefinition(MACBOOK_LAYOUTS[key].outline);
    updateStudioGround();
    sololitLayer = new THREE.Group();
    sololitLayer.name = `Sololit board — ${MACBOOK_LAYOUTS[key].label}`;
    stickerLayer = new THREE.Group();
    stickerLayer.name = `DXF release paper — ${MACBOOK_LAYOUTS[key].label}`;
    alcantaraLayer = new THREE.Group();
    alcantaraLayer.name = `Reusable 0.4 mm Alcantara only — ${MACBOOK_LAYOUTS[key].label}`;
    alcantaraLayer.userData.paperIncluded = false;
    alcantaraLayer.userData.sololitIncluded = false;
    stickerLayer.add(alcantaraLayer);
    fibreSystems = [];
    fibreCount = 0;
    alcantaraSurfaces = [];
    alcantaraSubstrates = [];
    fibreNormalField = null;
    lastFibrePoint = null;
    brushedFibres = 0;
    fibreInteractionDirty = false;
    layerProgress = 0;
    try {
      await buildPanel(
        frontTexture,
        linerTexture,
        alcantaraTexture,
        alcantaraHeightTexture,
        alcantaraRoughnessTexture,
        textures.sololitInnerTexture,
        textures.sololitLaserHeightTexture,
        fibreMask,
      );
    } catch (error) {
      activeLayoutKey = previous.activeLayoutKey;
      sololitLayer = previous.sololitLayer;
      stickerLayer = previous.stickerLayer;
      alcantaraLayer = previous.alcantaraLayer;
      fibreSystems = previous.fibreSystems;
      fibreCount = previous.fibreCount;
      alcantaraSurfaces = previous.alcantaraSurfaces;
      alcantaraSubstrates = previous.alcantaraSubstrates;
      fibreNormalField = previous.fibreNormalField;
      layerProgress = previousLayerProgress;
      updateProductDefinition(MACBOOK_LAYOUTS[previous.activeLayoutKey].outline);
      updateStudioGround();
      sceneDirty = true;
      throw error;
    }
    alcantaraLayer.userData.surfaceLinks = alcantaraSurfaces.map((surface) => [surface, surface]);
    alcantaraLayer.userData.fibreLinks = fibreSystems.map((system) => [system.mesh, system.mesh]);
    const record = {
      key,
      sololitLayer,
      stickerLayer,
      alcantaraLayer,
      fibreSystems,
      fibreCount,
      alcantaraSurfaces,
      alcantaraSubstrates,
      fibreNormalField,
      productY: product.position.y,
    };
    panelCache.set(key, record);
    return record;
  }

  function activateLayoutPanel(record) {
    activeLayoutKey = record.key;
    updateProductDefinition(MACBOOK_LAYOUTS[record.key].outline);
    updateStudioGround();
    product.clear();
    sololitLayer = record.sololitLayer;
    stickerLayer = record.stickerLayer;
    alcantaraLayer = record.alcantaraLayer;
    // Restoring a record whose real Alcantara is currently seated on an applied
    // MacBook must not pull it back into the hidden standalone panel.
    if (alcantaraLayer.parent !== stickerLayer && alcantaraLayer !== activeAppliedSticker) {
      stickerLayer.add(alcantaraLayer);
      alcantaraLayer.position.set(0, 0, 0);
      alcantaraLayer.quaternion.identity();
      alcantaraLayer.scale.set(1, 1, 1);
    }
    fibreSystems = record.fibreSystems;
    fibreCount = record.fibreCount;
    alcantaraSurfaces = record.alcantaraSurfaces;
    alcantaraSubstrates = record.alcantaraSubstrates;
    fibreNormalField = record.fibreNormalField;
    product.position.y = record.productY;
    product.add(sololitLayer, stickerLayer);
    lastFibrePoint = null;
    pointerStart = null;
    brushedFibres = 0;
    fibreInteractionDirty = false;
    applyMaterialSettings(false);
    renderer.renderLists.dispose();
    syncMaterialControls();
  }

  function syncAppliedSticker(group) {
    if (!group) return;
    group.userData.surfaceLinks.forEach(([source, target]) => {
      target.position.z = source.position.z;
    });
    group.userData.fibreLinks.forEach(([source, target]) => {
      target.count = source.count;
      target.visible = materialState.fibresVisible;
      target.castShadow = materialState.fibreShadows;
      target.receiveShadow = materialState.fibreShadows;
    });
  }

  function buildAppliedStickerPreview(key, model) {
    const panel = panelCache.get(key);
    const group = new THREE.Group();
    group.name = `Warm-up preview — ${MACBOOK_LAYOUTS[key].label} — no paper or Sololit`;
    group.userData.surfaceLinks = [];
    group.userData.fibreLinks = [];
    group.userData.paperIncluded = false;
    group.userData.sololitIncluded = false;
    group.userData.macbookFinish = model.finish;

    // Share the exact DXF geometry and colour materials. No release-liner mesh
    // or Sololit mesh is referenced by this assembly.
    panel.alcantaraSubstrates.forEach((source) => {
      const substrate = source.clone();
      substrate.name = `Applied ${source.name}`;
      substrate.visible = true;
      group.add(substrate);
    });
    panel.alcantaraSurfaces.forEach((source) => {
      const surface = source.clone();
      surface.name = `Applied ${source.name}`;
      surface.visible = true;
      group.add(surface);
      group.userData.surfaceLinks.push([source, surface]);
    });
    panel.fibreSystems.forEach((system) => {
      const source = system.mesh;
      // InstancedMesh.clone() would copy all 480,000 matrices before we replace
      // them with the shared live buffer. Construct the lightweight view directly.
      const fibres = new THREE.InstancedMesh(source.geometry, source.material, source.instanceMatrix.count);
      fibres.instanceMatrix = source.instanceMatrix;
      fibres.instanceColor = source.instanceColor;
      fibres.count = source.count;
      fibres.position.copy(source.position);
      fibres.quaternion.copy(source.quaternion);
      fibres.scale.copy(source.scale);
      fibres.castShadow = source.castShadow;
      fibres.receiveShadow = source.receiveShadow;
      fibres.customDepthMaterial = source.customDepthMaterial;
      fibres.boundingBox = source.boundingBox?.clone() ?? null;
      fibres.boundingSphere = source.boundingSphere?.clone() ?? null;
      fibres.name = `Applied ${source.name}`;
      fibres.raycast = () => {};
      group.add(fibres);
      group.userData.fibreLinks.push([source, fibres]);
    });

    const totalDepth = 3.55 * SCENE_UNITS_PER_MM;
    const boardBack = totalDepth / 2 - 3 * SCENE_UNITS_PER_MM;
    const alcantaraBack = boardBack - 0.4 * SCENE_UNITS_PER_MM;
    // Match the prepared enclosure's yaw as well as its horizontal deck.
    group.quaternion.copy(APPLIED_ALCANTARA_QUATERNION);
    group.position.set(0, model.deckY - alcantaraBack, 0);
    group.userData.restY = group.position.y;
    syncAppliedSticker(group);
    return group;
  }

  function appliedStickerRestPosition(model) {
    const totalDepth = 3.55 * SCENE_UNITS_PER_MM;
    const boardBack = totalDepth / 2 - 3 * SCENE_UNITS_PER_MM;
    const alcantaraBack = boardBack - 0.4 * SCENE_UNITS_PER_MM;
    return new THREE.Vector3(0, model.deckY - alcantaraBack, 0);
  }

  function setAppliedStickerRest(sticker, model) {
    // One shared transform keeps the visible object, warm-up and animation
    // target identical. Its face normal is world +Y, with no roll.
    sticker.quaternion.copy(APPLIED_ALCANTARA_QUATERNION);
    sticker.position.copy(appliedStickerRestPosition(model));
    sticker.scale.set(1, 1, 1);
    sticker.userData.restY = sticker.position.y;
    syncAppliedSticker(sticker);
  }

  function detachActualAlcantara(record, model, seat = false) {
    const sticker = record.alcantaraLayer;
    scene.attach(sticker);
    sticker.userData.macbookFinish = model.finish;
    if (seat) setAppliedStickerRest(sticker, model);
    return sticker;
  }

  function returnActualAlcantara(record) {
    const sticker = record.alcantaraLayer;
    record.stickerLayer.add(sticker);
    sticker.position.set(0, 0, 0);
    sticker.quaternion.identity();
    sticker.scale.set(1, 1, 1);
    return sticker;
  }

  function prepareMacbook(root, key) {
    const config = MACBOOK_LAYOUTS[key];
    const finish = config.defaultFinish;
    const variant = config.variants[finish];
    const cacheKey = macbookCacheKey(key, finish);
    const finishMaterials = [];
    const seenMaterials = new Set();
    root.name = `${config.label} — ${MACBOOK_FINISHES[finish].label} enclosure`;
    root.userData.macbookFinish = finish;
    root.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        // Tiny opaque-backed trim pieces declare KHR_materials_transmission, which
        // otherwise forces Three.js to render the entire scene (including millions
        // of fibre triangles) a second time into a transmission target every frame.
        if (material.transmission > 0) {
          material.transmission = 0;
          material.needsUpdate = true;
        }
        const isSpeakerGrille = (key === 'pro-14-m1-pro' && material.name === 'sccsZdYMrCQswJK')
          || (key === 'pro-16-m1-pro' && material.name === 'fNHiBfcxHUJCahl');
        if (material.color && !seenMaterials.has(material)) {
          seenMaterials.add(material);
          finishMaterials.push({
            material,
            name: material.name,
            color: material.color.clone(),
            metalness: material.metalness,
            roughness: material.roughness,
          });
        }
        if (material.normalMap) {
          if (isSpeakerGrille) {
            const texture = material.normalMap;
            texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            texture.minFilter = THREE.LinearMipmapLinearFilter;
            texture.magFilter = THREE.LinearFilter;
            texture.generateMipmaps = true;
            texture.needsUpdate = true;
          } else {
            material.normalMap = null;
            material.needsUpdate = true;
          }
        }
        for (const textureKey of ['map', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          const texture = material[textureKey];
          if (!texture) continue;
          texture.wrapS = texture.wrapT = isSpeakerGrille ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
          texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.generateMipmaps = true;
          texture.needsUpdate = true;
        }
      }
    });
    root.updateMatrixWorld(true);
    const deck = root.getObjectByName(variant.deckNode);
    if (!deck) throw new Error(`The measured keyboard deck is missing from ${config.label} — ${MACBOOK_FINISHES[finish].label}.`);
    const rawDeckBounds = new THREE.Box3().setFromObject(deck, true);
    const rawFullBounds = new THREE.Box3().setFromObject(root);
    const rawDeckSize = rawDeckBounds.getSize(new THREE.Vector3());
    const rawDeckCentre = rawDeckBounds.getCenter(new THREE.Vector3());
    const modelScale = (config.outline.width * SCENE_UNITS_PER_MM) / rawDeckSize.x;
    root.scale.setScalar(modelScale);
    // Normalize around the measured deck centre, not the GLB's arbitrary root.
    // Yaw first, then translate the rotated centre back to the origin; otherwise
    // the whole laptop would orbit away from its Alcantara during preparation.
    root.rotation.y = Math.PI;
    const rotatedDeckCentre = rawDeckCentre.clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
      .multiplyScalar(modelScale);
    root.position.set(
      -rotatedDeckCentre.x,
      -rawFullBounds.min.y * modelScale,
      -rotatedDeckCentre.z,
    );
    root.updateMatrixWorld(true);
    const deckBounds = new THREE.Box3().setFromObject(deck, true);
    const fullBounds = new THREE.Box3().setFromObject(root);
    const deckSize = deckBounds.getSize(new THREE.Vector3());
    const fullSize = fullBounds.getSize(new THREE.Vector3());
    root.userData.dimensionsMillimetres = {
      width: config.outline.width,
      depth: config.outline.height,
    };
    return {
      key,
      finish,
      cacheKey,
      root,
      deckY: deckBounds.max.y,
      height: fullSize.y,
      deckWidth: deckSize.x,
      deckDepth: deckSize.z,
      deckMin: deckBounds.min.toArray(),
      deckMax: deckBounds.max.toArray(),
      finishMaterials,
      blackEnclosureMaterialCount: 0,
      blackEnclosureColours: [],
    };
  }

  function applyMacbookFinish(model, key, finish) {
    const config = MACBOOK_LAYOUTS[key];
    if (!config?.variants[finish]) throw new RangeError(`Unknown MacBook finish: ${key} — ${finish}`);
    const paletteFinish = finish === 'black' ? 'space-gray' : finish;
    const overrides = MACBOOK_FINISH_MATERIALS[key]?.[paletteFinish] ?? {};
    const blackEnclosureMaterials = new Set();
    model.finishMaterials.forEach((entry) => {
      const { material, name } = entry;
      const override = overrides[name];
      material.color.copy(entry.color);
      if (Number.isFinite(entry.metalness)) material.metalness = entry.metalness;
      if (Number.isFinite(entry.roughness)) material.roughness = entry.roughness;
      if (override?.c) material.color.fromArray(override.c);
      if (Number.isFinite(override?.m)) material.metalness = override.m;
      if (Number.isFinite(override?.r)) material.roughness = override.r;
      if (finish === 'black') {
        const colour = material.color;
        const isSpaceGrayEnclosure = Math.abs(colour.r - 0.17409) < 0.00002
          && Math.abs(colour.g - 0.17562) < 0.00002
          && Math.abs(colour.b - 0.18326) < 0.00002;
        if (isSpaceGrayEnclosure) {
          colour.setRGB(0.028, 0.03, 0.034);
          blackEnclosureMaterials.add(material);
        }
      }
    });
    model.finish = finish;
    model.root.name = `${config.label} — ${MACBOOK_FINISHES[finish].label} enclosure`;
    model.root.userData.macbookFinish = finish;
    model.blackEnclosureMaterialCount = blackEnclosureMaterials.size;
    model.blackEnclosureColours = [...blackEnclosureMaterials].map((material) => material.color.toArray());
    if (activeAppliedSticker && activeLayoutKey === key) activeAppliedSticker.userData.macbookFinish = finish;
    sceneDirty = true;
    // Colour, metalness and roughness do not alter the enclosure silhouette.
    // Reuse the current shadow map instead of redrawing the full fibre pile.
    return model;
  }

  async function prewarmMacbookModel(model) {
    if (warmedMacbooks.has(model.cacheKey)) return;
    if (!macbookWarmupScene) {
      macbookWarmupScene = new THREE.Scene();
      macbookWarmupScene.background = WHITE;
      macbookWarmupScene.fog = scene.fog;
      macbookWarmupScene.environment = scene.environment;
      macbookWarmupScene.environmentIntensity = scene.environmentIntensity;
      scene.traverse((object) => {
        if (!object.isLight) return;
        const light = object.clone();
        if (light.isDirectionalLight) {
          light.target = object.target.clone();
          macbookWarmupScene.add(light.target);
        }
        if (light.castShadow) {
          // Never share or dispose the visible scene's shadow render target.
          light.shadow.map = null;
          light.shadow.mapSize.set(32, 32);
        }
        macbookWarmupScene.add(light);
      });
    }
    const warmModel = model.root.clone(true);
    // A fresh lightweight view prevents warm-up from reparenting the Alcantara
    // group that may already be visible on another cached MacBook finish.
    const warmSticker = buildAppliedStickerPreview(model.key, model);
    macbookWarmupScene.add(warmModel, warmSticker);
    const target = new THREE.Vector3(0, model.height * 0.42, 0);
    const warmCamera = new THREE.PerspectiveCamera(33, 1, 0.05, 160);
    const distance = Math.max(model.deckWidth, model.deckDepth, model.height) * 2.3;
    warmCamera.position.copy(target).add(new THREE.Vector3(0.48, 0.42, -0.84).normalize().multiplyScalar(distance));
    warmCamera.lookAt(target);
    const previousTarget = renderer.getRenderTarget();
    try {
      await renderer.compileAsync(macbookWarmupScene, warmCamera);
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(macbookWarmupTarget);
      renderer.render(macbookWarmupScene, warmCamera);
      warmedMacbooks.add(model.cacheKey);
    } finally {
      macbookWarmupScene.remove(warmModel);
      macbookWarmupScene.remove(warmSticker);
      renderer.setRenderTarget(previousTarget);
      renderer.renderLists.dispose();
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function disposeMacbookModel(model) {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    model.root.traverse((object) => {
      if (!object.isMesh) return;
      if (object.geometry) geometries.add(object.geometry);
      const slots = Array.isArray(object.material) ? object.material : [object.material];
      slots.forEach((material) => {
        if (!material) return;
        materials.add(material);
        Object.values(material).forEach((value) => {
          if (value?.isTexture) textures.add(value);
        });
      });
    });
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
    geometries.forEach((geometry) => geometry.dispose());
    model.root.removeFromParent();
  }

  function pruneMacbookCache() {
    if (resolvedMacbooks.size <= MACBOOK_CACHE_LIMIT) return;
    for (const [cacheKey, model] of resolvedMacbooks) {
      if (resolvedMacbooks.size <= MACBOOK_CACHE_LIMIT) break;
      const isDefault = model.finish === MACBOOK_LAYOUTS[model.key].defaultFinish;
      if (isDefault || model === activeMacbook) continue;
      resolvedMacbooks.delete(cacheKey);
      macbookCache.delete(cacheKey);
      warmedMacbooks.delete(cacheKey);
      disposeMacbookModel(model);
    }
    renderer.renderLists.dispose();
    renderer.shadowMap.needsUpdate = true;
  }

  function loadMacbook(key, finish = selectedMacbookFinishes.get(key)) {
    const config = MACBOOK_LAYOUTS[key];
    if (!config?.variants[finish]) return Promise.reject(new RangeError(`Unknown MacBook finish: ${key} — ${finish}`));
    const variant = config.variants[config.defaultFinish];
    const cacheKey = macbookCacheKey(key, finish);
    if (!macbookCache.has(cacheKey)) {
      const request = macbookLoader.loadAsync(variant.model)
        .then(async (gltf) => {
          const prepared = prepareMacbook(gltf.scene, key);
          await prewarmMacbookModel(prepared);
          resolvedMacbooks.delete(cacheKey);
          resolvedMacbooks.set(cacheKey, prepared);
          pruneMacbookCache();
          return prepared;
        })
        .catch((error) => {
          macbookCache.delete(cacheKey);
          throw error;
        });
      macbookCache.set(cacheKey, request);
      request.catch(() => {});
    }
    return macbookCache.get(cacheKey).then((model) => applyMacbookFinish(model, key, finish));
  }

  function mountAppliedMacbook(key, model, seatSticker = true) {
    const record = panelCache.get(key);
    macbookPlacement.clear();
    macbookPlacement.add(model.root);
    activeMacbook = model;
    activeAppliedSticker = detachActualAlcantara(record, model, seatSticker);
    activeAppliedSticker.userData.restY = appliedStickerRestPosition(model).y;
    macbookSceneHeight = model.height;
    updateProductDefinition(MACBOOK_LAYOUTS[key].outline);
    updateStudioGround();
    applyMaterialSettings(false);
    renderer.shadowMap.needsUpdate = true;
  }

  function applicationPhase(start, end, progress) {
    const t = THREE.MathUtils.clamp((progress - start) / (end - start), 0, 1);
    // Cubic in/out easing gives each physical stage a deliberate start and a
    // gentle stop without introducing camera or board roll.
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function updateApplicationTransition() {
    if (!applicationTransition) return;
    const state = applicationTransition;
    const now = performance.now();
    // Visual regression capture can hold the exact hand-off frame without the
    // next shadow redraw changing it while the browser reads back the canvas.
    if (state.paused) {
      state.lastFrame = now;
      return;
    }
    sceneDirty = true;
    // Preserve every named stage after a long GPU frame or a paused tab.
    // The shortest removal stage spans 10% of the timeline, so a 1/12 cap
    // guarantees that even a slow renderer presents it before completion.
    state.elapsed += Math.min(Math.max(now - state.lastFrame, 0), state.duration / 12);
    state.lastFrame = now;
    const raw = THREE.MathUtils.clamp(state.elapsed / state.duration, 0, 1);
    state.progress = raw;
    // The Sololit group never rotates during either hand-off.
    product.rotation.set(0, 0, 0);
    sololitLayer.rotation.set(0, 0, 0);

    if (state.destination) {
      const exit = applicationPhase(0, 0.36, raw);
      const turn = applicationPhase(0.36, 0.7, raw);
      const enter = applicationPhase(0.32, 0.8, raw);
      const seat = applicationPhase(0.72, 1, raw);
      const reframe = applicationPhase(0.36, 0.7, raw);
      const centre = state.dynamicCentre.lerpVectors(
        state.panelCentrePosition,
        state.centrePosition,
        reframe,
      );
      // From the shared negative-Z home camera, world -X is screen-right.
      // The board exits right while the MacBook enters from the left.
      product.position.x = -state.travel * exit;
      macbookPlacement.position.set(state.travel * (1 - enter), 0, 0);
      state.sticker.position.lerpVectors(state.startPosition, centre, exit);
      if (seat > 0) state.sticker.position.lerpVectors(centre, state.restPosition, seat);
      state.sticker.quaternion.slerpQuaternions(state.startQuaternion, state.appliedQuaternion, turn);
      state.stage = raw < 0.36 ? 'centre-and-exit' : raw < 0.72 ? 'rotate-to-deck' : 'seat-on-macbook';
      if (raw >= 0.36 && !state.cameraStarted) {
        state.cameraStarted = true;
        goToView('home', false);
      }
      if (raw >= 1) {
        product.visible = false;
        product.position.x = -state.travel;
        macbookPlacement.position.set(0, 0, 0);
        setAppliedStickerRest(state.sticker, activeMacbook);
      }
    } else {
      const lift = applicationPhase(0, 0.26, raw);
      const exit = applicationPhase(0.16, 0.64, raw);
      const turnToPanel = applicationPhase(0.3, 0.7, raw);
      const clearForPaper = applicationPhase(0.26, 0.4, raw);
      const enter = applicationPhase(0.4, 0.9, raw);
      const restore = applicationPhase(0.72, 1, raw);
      // Removal mirrors the same screen-space lanes: MacBook exits left and
      // the already correctly faced Sololit board enters from the right.
      product.position.x = -state.travel * (1 - enter);
      macbookPlacement.position.set(state.travel * exit, 0, 0);
      state.sticker.position.lerpVectors(state.startPosition, state.centrePosition, lift);
      if (state.returnToSeparated) {
        // The reversed Alcantara must remain on the camera-facing side of the
        // release paper. Pull clear before the paper enters, then approach its
        // final pose from the front. Approaching from world Z = 0 would pass
        // the backing through the liner during the last part of the return.
        if (clearForPaper > 0) {
          state.sticker.position.lerpVectors(
            state.centrePosition,
            state.clearPosition,
            clearForPaper,
          );
        }
        if (restore > 0) {
          state.sticker.position.lerpVectors(
            state.clearPosition,
            state.standalonePosition,
            restore,
          );
        }
      } else if (restore > 0) {
        state.sticker.position.lerpVectors(state.centrePosition, state.standalonePosition, restore);
      }
      // Use the direct shortest orientation path for both return destinations.
      // Applied → Separated already shares the same Y yaw at both ends, so this
      // is one continuous 90° tilt about world X. Routing through identity would
      // incorrectly unwind that yaw and then add a second 180° rotation.
      state.sticker.quaternion.slerpQuaternions(
        state.startQuaternion,
        state.standaloneQuaternion,
        turnToPanel,
      );
      state.stage = raw < 0.3 ? 'lift-clear' : raw < 0.4 ? 'macbook-exit' : raw < 0.72 ? 'rotate-to-panel' : 'panel-return';
      if (raw >= 1) {
        product.visible = true;
        product.position.x = 0;
        macbookPlacement.position.set(state.travel, 0, 0);
        state.sticker.position.copy(state.standalonePosition);
        state.sticker.quaternion.copy(state.standaloneQuaternion);
      }
    }
    renderer.shadowMap.needsUpdate = true;
    if (raw >= 1) {
      applicationTransition = null;
      state.resolve(true);
    }
  }

  function animateApplication(destination, returnToSeparated = false) {
    if (captureMode || reducedMotion) return Promise.resolve(true);
    const model = activeMacbook;
    const sticker = activeAppliedSticker;
    const record = panelCache.get(activeLayoutKey);
    const travel = Math.max(8, model.deckWidth * 2.2);
    const centrePosition = new THREE.Vector3(0, model.height * 0.36, 0);
    const panelCentrePosition = new THREE.Vector3(
      0,
      -0.1 * PRODUCT.height / (215 * SCENE_UNITS_PER_MM),
      0,
    );
    layoutStatus.textContent = destination ? 'Applying the sticker…' : 'Removing the sticker…';
    product.visible = true;
    product.rotation.set(0, 0, 0);
    sololitLayer.rotation.set(0, 0, 0);
    layerProgress = 1;
    applyLayerSeparation(1);
    // For a direct return to Assembled, keep the incoming paper square with
    // the board. The detached Alcantara only stands upright; neither it nor
    // the paper performs a separated-view yaw followed by a counter-yaw.
    if (!destination && !returnToSeparated) applyLayerSeparation(1, 0);

    const state = {
      destination,
      returnToSeparated: !destination && returnToSeparated,
      sticker,
      travel,
      centrePosition,
      panelCentrePosition,
      dynamicCentre: new THREE.Vector3(),
      startPosition: sticker.position.clone(),
      startQuaternion: sticker.quaternion.clone(),
      appliedQuaternion: APPLIED_ALCANTARA_QUATERNION.clone(),
      restPosition: appliedStickerRestPosition(model),
      standalonePosition: new THREE.Vector3(),
      clearPosition: new THREE.Vector3(),
      standaloneQuaternion: new THREE.Quaternion(),
      lastFrame: performance.now(),
      elapsed: 0,
      duration: destination ? 2400 : 2200,
      progress: 0,
      stage: destination ? 'centre-and-exit' : 'lift-clear',
      cameraStarted: false,
    };

    product.position.set(0, record.productY, 0);
    product.updateWorldMatrix(true, true);
    stickerLayer.getWorldPosition(state.standalonePosition);
    stickerLayer.getWorldQuaternion(state.standaloneQuaternion);
    state.clearPosition.copy(centrePosition);
    state.clearPosition.z = state.standalonePosition.z - Math.max(0.85, PRODUCT.totalDepth * 4);
    if (destination) {
      product.position.x = 0;
      macbookPlacement.position.set(travel, 0, 0);
    } else {
      product.position.x = -travel;
      macbookPlacement.position.set(0, 0, 0);
    }

    // Both assemblies are airborne during the exchange. Hiding the receivers
    // prevents the old floor from cutting through the vertically held panel.
    studioGround.ground.visible = false;
    studioGround.shadowPlane.visible = false;
    studioGround.contact.visible = false;
    return new Promise((resolve) => {
      state.resolve = resolve;
      applicationTransition = state;
      updateApplicationTransition();
      syncModeControls();
    });
  }

  function syncMacbookFinishControls() {
    const finish = selectedMacbookFinishes.get(activeLayoutKey);
    macbookColourSection.hidden = false;
    if (macbookColourValue) macbookColourValue.textContent = viewerMessages.finishes[finish] || MACBOOK_FINISHES[finish].label;
    macbookColourOptions.setAttribute('aria-busy', String(appliedBusy && appliedToMacBook));
    macbookFinishButtons.forEach((button) => {
      const selected = button.dataset.macbookFinish === finish;
      button.setAttribute('aria-checked', String(selected));
      button.tabIndex = selected ? 0 : -1;
      button.disabled = !layoutsReady || appliedBusy;
    });
  }

  function renderMacbookFinishOptions() {
    if (renderedFinishLayout === activeLayoutKey) {
      syncMacbookFinishControls();
      return;
    }
    renderedFinishLayout = activeLayoutKey;
    const config = MACBOOK_LAYOUTS[activeLayoutKey];
    macbookFinishButtons = config.finishOrder.map((finish) => {
      const preset = MACBOOK_FINISHES[finish];
      const button = document.createElement('button');
      button.className = 'colour-option finish-option';
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.dataset.macbookFinish = finish;
      const localizedLabel = viewerMessages.finishes[finish] || preset.label;
      button.setAttribute('aria-label', localizedLabel);
      button.title = localizedLabel;
      const swatch = document.createElement('span');
      swatch.className = 'colour-swatch';
      swatch.style.setProperty('--swatch', preset.swatch);
      swatch.setAttribute('aria-hidden', 'true');
      button.append(swatch);
      button.addEventListener('click', () => {
        setMacbookFinish(finish).catch(() => {});
      });
      button.addEventListener('keydown', (event) => {
        const index = macbookFinishButtons.indexOf(button);
        let next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % macbookFinishButtons.length;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + macbookFinishButtons.length) % macbookFinishButtons.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = macbookFinishButtons.length - 1;
        if (next === null) return;
        event.preventDefault();
        macbookFinishButtons[next].focus();
        macbookFinishButtons[next].click();
      });
      return button;
    });
    macbookColourOptions.replaceChildren(...macbookFinishButtons);
    syncMacbookFinishControls();
  }

  function syncModeControls() {
    const activeStage = stageIntent ?? (appliedToMacBook ? 'applied' : (separated ? 'separated' : 'assembled'));
    stageSelector.setAttribute('aria-busy', String(appliedBusy));
    stageButtons.forEach((button) => {
      const selected = button.dataset.stage === activeStage;
      button.setAttribute('aria-checked', String(selected));
      button.tabIndex = selected ? 0 : -1;
      button.disabled = !layoutsReady || appliedBusy;
    });
    fibreButton.disabled = appliedBusy;
    layoutSelect.disabled = !layoutsReady || appliedBusy;
    controls.enabled = !appliedBusy;
    viewButtons.forEach((button) => { button.disabled = appliedBusy; });
    rotateButton.disabled = appliedBusy || reducedMotion;
    document.getElementById('reset').disabled = appliedBusy;
    document.getElementById('material-note').textContent = appliedToMacBook
      ? viewerMessages.materialApplied
      : viewerMessages.materialStandalone;
    if (appliedToMacBook) {
      hintText.textContent = viewerMessages.hintApplied;
    }
    syncMacbookFinishControls();
    updateStatus();
  }

  async function setApplied(value, returnToSeparated = false, forceInstant = false) {
    const destination = Boolean(value);
    if (appliedBusy || destination === appliedToMacBook || (!layoutsReady && !forceInstant)) return false;
    appliedBusy = true;
    applicationIntent = destination;
    stageIntent = destination ? 'applied' : (returnToSeparated ? 'separated' : 'assembled');
    macbookColourStatus.textContent = '';
    syncModeControls();
    transition = null;
    layerTransition?.resolve?.(false);
    layerTransition = null;
    setRotating(false, false);
    const instant = forceInstant || captureMode || reducedMotion;
    const key = activeLayoutKey;
    const record = panelCache.get(key);
    if (destination) {
      layoutStatus.textContent = viewerMessages.preparing;
      try {
        // Load before changing the visible scene, so a failed transfer never
        // strands the user between the two modes.
        const model = await loadMacbook(key);
        if (layerProgress < 0.9999) layoutStatus.textContent = viewerMessages.separatingFirst;
        await setSeparated(true, instant, false);
        appliedToMacBook = true;
        // In the animated path this detaches the exact source group in place.
        // In the instant path it also seats the same group on the deck.
        mountAppliedMacbook(key, model, instant);
        separated = false;
        if (instant) {
          product.visible = false;
          product.position.x = -Math.max(8, model.deckWidth * 2.2);
          macbookPlacement.position.set(0, 0, 0);
          goToView('home', true);
        } else {
          // The camera reframes only after the board has exited squarely.
          await animateApplication(true);
        }
        layoutStatus.textContent = '';
      } catch {
        applicationTransition = null;
        appliedToMacBook = false;
        returnActualAlcantara(record);
        activeAppliedSticker = null;
        product.visible = true;
        product.position.x = 0;
        macbookPlacement.position.set(0, MACBOOK_HIDDEN_Y, 0);
        studioGround.ground.visible = true;
        studioGround.shadowPlane.visible = true;
        studioGround.contact.visible = true;
        updateProductDefinition(boardOutline);
        updateStudioGround();
        applyMaterialSettings(false);
        layoutStatus.textContent = viewerMessages.modelError;
      }
    } else {
      // Removal always clears the drawing, while preserving the identical
      // Alcantara objects for their return to the standalone panel.
      resetFibres(false);
      separated = true;
      if (!instant) await animateApplication(false, returnToSeparated);
      applicationTransition = null;
      appliedToMacBook = false;
      resetFibres(false);
      macbookPlacement.position.set(0, MACBOOK_HIDDEN_Y, 0);
      returnActualAlcantara(record);
      activeAppliedSticker = null;
      product.visible = true;
      product.position.set(0, record.productY, 0);
      macbookSceneHeight = 0;
      separated = true;
      layerProgress = 1;
      applyLayerSeparation(1, returnToSeparated ? 1 : 0);
      updateProductDefinition(boardOutline);
      updateStudioGround();
      applyMaterialSettings(false);
      if (returnToSeparated) {
        // Applied ↔ Separated ends at the exploded panel. Do not start another
        // tween or clear the user's chosen destination by forcing reassembly.
        separated = true;
        layerProgress = 1;
        applyLayerSeparation(1);
        hintText.textContent = viewerMessages.hintSeparated;
        goToView('home', instant);
      } else {
        hintText.textContent = viewerMessages.hintAssembled;
        const assembling = setSeparated(false, instant, false, 0);
        goToView('home', instant);
        await assembling;
      }
    }
    studioGround.ground.visible = true;
    studioGround.shadowPlane.visible = true;
    studioGround.contact.visible = true;
    appliedBusy = false;
    applicationIntent = null;
    stageIntent = null;
    syncLayoutControls();
    syncModeControls();
    if (captureMode) render();
    return destination === appliedToMacBook;
  }

  function currentProductStage() {
    if (appliedToMacBook) return 'applied';
    return separated ? 'separated' : 'assembled';
  }

  async function setStandaloneStage(destination) {
    appliedBusy = true;
    stageIntent = destination;
    applicationIntent = null;
    transition = null;
    setRotating(false, false);
    syncModeControls();
    try {
      const instant = captureMode || reducedMotion;
      const changed = await setSeparated(destination === 'separated', instant, true);
      return changed !== false && currentProductStage() === destination;
    } finally {
      appliedBusy = false;
      stageIntent = null;
      syncModeControls();
      if (captureMode) render();
    }
  }

  async function setStage(destination) {
    if (!['assembled', 'separated', 'applied'].includes(destination) || appliedBusy || !layoutsReady) return false;
    const current = currentProductStage();
    if (current === destination) return true;
    const restoreFocus = stageSelector.contains(document.activeElement);
    let changed;
    if (destination === 'applied') changed = await setApplied(true);
    else if (current === 'applied') changed = await setApplied(false, destination === 'separated');
    else changed = await setStandaloneStage(destination);
    if (restoreFocus) {
      stageButtons.find((button) => button.dataset.stage === destination)?.focus({ preventScroll: true });
    }
    return changed;
  }

  async function setMacbookFinish(finish) {
    const key = activeLayoutKey;
    const config = MACBOOK_LAYOUTS[key];
    if (appliedBusy || !config.variants[finish]) return false;
    // Finish selection is always available. Before application it only updates
    // the chosen finish; the matching cached enclosure is coloured on Apply.
    if (!appliedToMacBook) {
      selectedMacbookFinishes.set(key, finish);
      macbookColourStatus.textContent = '';
      syncMacbookFinishControls();
      return true;
    }
    if (!activeMacbook) return false;
    if (activeMacbook.finish === finish) {
      macbookColourStatus.textContent = '';
      syncMacbookFinishControls();
      return true;
    }

    lastFibrePoint = null;
    const switchStarted = performance.now();
    try {
      // No model swap, network request, parser, shader warm-up or camera move.
      // Only existing PBR uniforms change, exactly like the Alcantara swatches.
      applyMacbookFinish(activeMacbook, key, finish);
      selectedMacbookFinishes.set(key, finish);
      lastMacbookFinishSwitchMs = performance.now() - switchStarted;
      macbookColourStatus.textContent = '';
      syncMacbookFinishControls();
      return true;
    } catch {
      macbookColourStatus.textContent = viewerText(viewerMessages.finishError, { label: viewerMessages.finishes[finish] || MACBOOK_FINISHES[finish].label });
      return false;
    }
  }

  function syncLayoutControls() {
    const config = MACBOOK_LAYOUTS[activeLayoutKey];
    layoutSelect.value = activeLayoutKey;
    const dimensions = `${config.outline.width.toFixed(1)} × ${config.outline.height.toFixed(1)} mm`;
    layoutDimensions.textContent = viewerText(
      appliedToMacBook ? viewerMessages.dimensionsApplied : viewerMessages.dimensionsStandalone,
      { dimensions },
    );
    renderMacbookFinishOptions();
  }

  async function layoutTextures(key) {
    const cached = layoutTextureCache.get(key);
    if (cached) return cached;
    const config = MACBOOK_LAYOUTS[key];
    const pending = Promise.all([
      dynamicTextureLoader.loadAsync(config.laser),
      dynamicTextureLoader.loadAsync(config.laserHeight),
    ]).then(([sololitInnerTexture, sololitLaserHeightTexture]) => ({
      sololitInnerTexture,
      sololitLaserHeightTexture,
    }));
    layoutTextureCache.set(key, pending);
    try {
      const loaded = await pending;
      layoutTextureCache.set(key, loaded);
      return loaded;
    } catch (error) {
      if (layoutTextureCache.get(key) === pending) layoutTextureCache.delete(key);
      throw error;
    }
  }

  async function setLayout(key) {
    if (!MACBOOK_LAYOUTS[key]) throw new RangeError(`Unknown MacBook layout: ${key}`);
    if (key === activeLayoutKey) {
      layoutStatus.textContent = '';
      syncLayoutControls();
      return true;
    }
    if (appliedBusy) return false;

    const switchStarted = performance.now();
    const restoreView = currentView || 'home';
    const restoreMacro = viewerRoot.classList.contains('macro-view');
    const restoreProgress = layerProgress;
    const targetFinish = selectedMacbookFinishes.get(key);
    appliedBusy = true;
    layoutStatus.textContent = viewerText(viewerMessages.building, { label: MACBOOK_LAYOUTS[key].label });
    syncModeControls();
    try {
      // Alternate layouts, fibre masks and MacBook models are fetched and built
      // on demand so first paint is never held hostage to the other variants.
      const modelPromise = appliedToMacBook ? loadMacbook(key, targetFinish) : Promise.resolve(null);
      const recordPromise = panelCache.get(key)
        ? Promise.resolve(panelCache.get(key))
        : Promise.all([layoutTextures(key), loadLayoutFibreMask(key)])
          .then(([textures, fibreMask]) => buildLayoutPanel(key, textures, fibreMask));
      const [model, record] = await Promise.all([modelPromise, recordPromise]);
      transition = null;
      layerTransition = null;
      setRotating(false, false);
      // Return the outgoing source assembly before clearing the old product;
      // otherwise an applied layout swap would strand it at scene root.
      if (appliedToMacBook) {
        returnActualAlcantara(panelCache.get(activeLayoutKey));
        activeAppliedSticker = null;
      }
      // Preserve the previous clean-swap invariant: a revisited panel never
      // inherits an earlier nap drawing, matching the existing reassembly rule.
      resetFibres(false);
      activateLayoutPanel(record);
      layerProgress = restoreProgress;
      applyLayerSeparation(layerProgress);
      if (appliedToMacBook) mountAppliedMacbook(key, model);
      if (restoreMacro) focusFibres(true);
      else goToView(restoreView, true);
      syncLayoutControls();
      layoutStatus.textContent = '';
      macbookColourStatus.textContent = '';
      lastLayoutSwitchMs = performance.now() - switchStarted;
      sceneDirty = true;
      render();
      return true;
    } catch {
      layoutStatus.textContent = viewerMessages.layoutError;
      syncLayoutControls();
      sceneDirty = true;
      return false;
    } finally {
      appliedBusy = false;
      syncModeControls();
    }
  }

  const manager = new THREE.LoadingManager();
  const textureLoader = new THREE.TextureLoader(manager);
  // Dynamic layout requests must not retrigger the initial loading manager.
  const dynamicTextureLoader = new THREE.TextureLoader();
  let frontTexture;
  let linerTexture;
  let alcantaraTexture;
  let alcantaraHeightTexture;
  let alcantaraRoughnessTexture;
  let sololitInnerTexture;
  let sololitLaserHeightTexture;
  let failed = false;

  manager.onProgress = (_url, loaded, total) => {
    if (!failed && total > 0) setLoadingProgress((loaded / total) * 85);
  };
  function loadLayoutFibreMask(key) {
    if (!fibreMaskCache.has(key)) {
      const pending = loadFibreMask(MACBOOK_LAYOUTS[key].fibreMask);
      fibreMaskCache.set(key, pending);
      pending.catch(() => {
        if (fibreMaskCache.get(key) === pending) fibreMaskCache.delete(key);
      });
    }
    return fibreMaskCache.get(key);
  }

  manager.onLoad = async () => {
    if (failed) return;
    setLoadingProgress(90);
    loadingTitle.textContent = viewerMessages.preparingProduct;
    layoutTextureCache.set('air-13-m2', { sololitInnerTexture, sololitLaserHeightTexture });
    window.__LAYOUTS_READY__ = false;
    window.__MACBOOKS_READY__ = false;
    try {
      loadingDetail.textContent = viewerText(viewerMessages.building, { label: MACBOOK_LAYOUTS['air-13-m2'].label });
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const fibreMask = await loadLayoutFibreMask('air-13-m2');
      const initialRecord = await buildLayoutPanel('air-13-m2', await layoutTextures('air-13-m2'), fibreMask);
      activateLayoutPanel(initialRecord);
      setLoadingProgress(95);
    } catch {
      failed = true;
      showFailure('webglError');
      return;
    }

    layoutsReady = true;
    syncLayoutControls();
    currentView = 'home';
    if (params.get('view') === 'fibres') {
      // Explicit inspection URLs remain useful for visual regression captures.
      setSeparated(true, true);
      focusFibres(true);
    } else if (params.get('layers') === 'separated') {
      setSeparated(true, true);
    } else {
      // Applied is the true initial state. Seat the real Alcantara directly,
      // without playing a startup transition or exposing an assembled frame.
      const initiallyApplied = await setApplied(true, false, true);
      if (!initiallyApplied) goToView('home', true);
    }
    await finishLoadingProgress();
    loading.classList.add('done');
    window.__SCENE_READY__ = true;
    syncModeControls();
    startAnimation();
    window.__LAYOUTS_READY__ = true;
    window.__MACBOOKS_READY__ = resolvedMacbooks.size > 0;
  };
  manager.onError = () => {
    failed = true;
    showFailure('textureError');
  };

  frontTexture = textureLoader.load('/textures/front.webp');
  linerTexture = textureLoader.load('/textures/liner.webp');
  alcantaraTexture = textureLoader.load('/textures/alcantara.webp');
  alcantaraHeightTexture = textureLoader.load('/textures/alcantara-height.webp');
  alcantaraRoughnessTexture = textureLoader.load('/textures/alcantara-roughness.webp');
  sololitInnerTexture = textureLoader.load('/textures/sololit-inner.webp');
  sololitLaserHeightTexture = textureLoader.load('/textures/sololit-laser-height.webp');

  layoutSelect.addEventListener('change', () => {
    setLayout(layoutSelect.value).catch(() => {});
  });
  viewButtons.forEach((button) => button.addEventListener('click', () => goToView(button.dataset.view)));
  document.getElementById('reset').addEventListener('click', () => goToView('home'));
  document.getElementById('zoom-in').addEventListener('click', () => zoom(0.82));
  document.getElementById('zoom-out').addEventListener('click', () => zoom(1.22));
  rotateButton.addEventListener('click', () => setRotating(!rotating));
  stageButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      setStage(button.dataset.stage).catch(() => {});
    });
    button.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % stageButtons.length;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + stageButtons.length - 1) % stageButtons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = stageButtons.length - 1;
      if (next === null) return;
      event.preventDefault();
      stageButtons[next].focus();
      stageButtons[next].click();
    });
  });
  fibreButton.addEventListener('click', () => focusFibres());
  materialSettingsButton.addEventListener('click', () => setMaterialPanel(materialPanel.hidden));
  closeMaterialButton.addEventListener('click', () => setMaterialPanel(false, true));
  colourGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-alcantara-colour]');
    if (!button || !colourGroup.contains(button) || button.disabled) return;
    materialState.alcantaraColor = button.dataset.alcantaraColour;
    applyMaterialSettings();
    syncMaterialControls();
    window.dispatchEvent(new CustomEvent('alcantara-colour-change', { detail: materialState.alcantaraColor }));
  });
  colourGroup.addEventListener('keydown', (event) => {
    const button = event.target.closest('button[data-alcantara-colour]');
    if (!button || !colourGroup.contains(button)) return;
    const buttons = colourButtons();
    const index = buttons.indexOf(button);
    if (index < 0) return;
    let next = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = buttons.length - 1;
    if (next === null) return;
    event.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  });
  document.getElementById('depth-enabled').addEventListener('change', (event) => {
    materialState.depthEnabled = event.target.checked;
    applyMaterialSettings();
    syncMaterialControls();
  });
  document.getElementById('fibres-visible').addEventListener('change', (event) => {
    materialState.fibresVisible = event.target.checked;
    lastFibrePoint = null;
    applyMaterialSettings();
    syncMaterialControls();
  });
  document.getElementById('fibre-shadows').addEventListener('change', (event) => {
    materialState.fibreShadows = event.target.checked;
    applyMaterialSettings();
    syncMaterialControls();
  });
  [
    ['depth-strength', 'depthMicrometers'],
    ['fibre-width', 'fibreWidth'],
    ['fibre-length', 'fibreLength'],
    ['fibre-count', 'fibreCountPercent'],
    ['brush-radius', 'brushRadiusMm'],
    ['darkening-intensity', 'darkeningIntensity'],
    ['whitening-intensity', 'whiteningIntensity'],
  ].forEach(([id, key]) => {
    document.getElementById(id).addEventListener('input', (event) => {
      materialState[key] = Number(event.target.value);
      applyMaterialSettings();
      syncMaterialControls();
    });
  });
  document.getElementById('reset-material').addEventListener('click', () => {
    Object.assign(materialState, MATERIAL_DEFAULTS);
    resetFibres();
    applyMaterialSettings();
    syncMaterialControls();
  });

  controls.addEventListener('start', () => {
    transition = null;
    if (rotating) setRotating(false);
    currentView = null;
    updateActiveView(null);
  });
  controls.addEventListener('change', () => {
    sceneDirty = true;
  });

  function hitProduct(event) {
    if (appliedToMacBook || appliedBusy) return false;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    product.updateWorldMatrix(true, true);
    return raycaster.intersectObject(product, true).some((hit) => hit.object.isMesh);
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    lastFibrePoint = null;
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false, view: currentView };
  }, { capture: true });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (pointerStart && event.pointerId === pointerStart.id) {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7) pointerStart.dragged = true;
      return;
    }
    if (event.pointerType === 'mouse') {
      const overFibres = brushFibres(event);
      renderer.domElement.style.cursor = overFibres ? 'crosshair' : (hitProduct(event) ? 'pointer' : 'grab');
    }
  });

  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.id) return;
    const click = !pointerStart.dragged
      && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) <= 7
      && hitProduct(event);
    const startView = pointerStart.view;
    pointerStart = null;
    if (click) {
      currentView = startView;
      updateActiveView(currentView);
      setStage(separated ? 'assembled' : 'separated').catch(() => {});
    } else {
      currentView = null;
      updateActiveView(null);
    }
  });

  renderer.domElement.addEventListener('pointercancel', () => {
    lastFibrePoint = null;
    pointerStart = null;
    renderer.domElement.style.cursor = 'grab';
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    lastFibrePoint = null;
    if (!pointerStart) renderer.domElement.style.cursor = 'grab';
  });

  renderer.domElement.addEventListener('keydown', (event) => {
    const key = event.key;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '0'].includes(key)) return;
    event.preventDefault();
    transition = null;
    if (key === '0') {
      goToView('home');
      return;
    }
    if (key === '+' || key === '=') {
      zoom(0.88);
      return;
    }
    if (key === '-') {
      zoom(1.14);
      return;
    }
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    if (key === 'ArrowLeft') spherical.theta -= 0.1;
    if (key === 'ArrowRight') spherical.theta += 0.1;
    if (key === 'ArrowUp') spherical.phi -= 0.1;
    if (key === 'ArrowDown') spherical.phi += 0.1;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.copy(new THREE.Vector3().setFromSpherical(spherical).add(controls.target));
    currentView = null;
    updateActiveView(null);
    controls.update();
    render();
  });

  addEventListener('keydown', (event) => {
    if (document.body.classList.contains('shop-open')) return;
    if (event.key === 'Escape' && !materialPanel.hidden) {
      event.preventDefault();
      setMaterialPanel(false, true);
      return;
    }
    if (event.target === renderer.domElement) return;
    if (event.target instanceof Element && event.target.closest('button,input,select,textarea,[contenteditable="true"]')) return;
    const shortcuts = { '1': 'home', '2': 'front', '3': 'back', '4': 'edge' };
    if (shortcuts[event.key]) goToView(shortcuts[event.key]);
    if (event.key.toLowerCase() === 'r') goToView('home');
    if (event.key.toLowerCase() === 's') setStage(separated ? 'assembled' : 'separated').catch(() => {});
  });

  addEventListener('resize', () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    applyStageSize(width, height);
    render();
  });

  if (typeof ResizeObserver !== 'undefined') {
    const stageResizeObserver = new ResizeObserver(() => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      const nextOffsetX = stageCardOffsetX();
      if (width === lastStageWidth && height === lastStageHeight && Math.abs(nextOffsetX - stageOffsetTarget) < 0.1) return;
      applyStageSize(width, height);
      render();
    });
    stageResizeObserver.observe(stage);
  }

  if (typeof IntersectionObserver !== 'undefined') {
    const stageVisibilityObserver = new IntersectionObserver((entries) => {
      stageVisible = entries[entries.length - 1]?.isIntersecting ?? true;
      if (stageVisible) sceneDirty = true;
    });
    stageVisibilityObserver.observe(stage);
  }

  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    showFailure('contextError');
  });

  window.__seek = () => {
    setRotating(false);
    transition = null;
    controls.update();
    render();
  };
  window.__play = () => {
    if (!captureMode) startAnimation();
  };

  function projectedScreenPosition(object) {
    const point = object.getWorldPosition(new THREE.Vector3()).project(camera);
    const bounds = renderer.domElement.getBoundingClientRect();
    return {
      ndcX: point.x,
      ndcY: point.y,
      depth: point.z,
      cssX: bounds.left + (point.x * 0.5 + 0.5) * bounds.width,
      cssY: bounds.top + (-point.y * 0.5 + 0.5) * bounds.height,
    };
  }

  function sololitLaserFacing() {
    const laserFace = sololitLayer.getObjectByName('Sololit reverse with DXF CO2-laser burned outlines');
    if (!laserFace) return null;
    const centre = laserFace.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(
      laserFace.getWorldQuaternion(new THREE.Quaternion()),
    );
    return normal.dot(camera.position.clone().sub(centre).normalize());
  }

  function appliedPaperBackingClearance() {
    if (!applicationTransition || applicationTransition.destination
      || !applicationTransition.returnToSeparated || !activeAppliedSticker) return null;
    const boardBack = PRODUCT.totalDepth / 2 - PRODUCT.depth;
    const alcantaraBack = boardBack - PRODUCT.alcantaraDepth;
    // In sticker-local space the paper's receiving plane is the Alcantara's
    // backing plane. Positive clearance means the backing is in front of the
    // liner; zero is exact contact. Negative values indicate penetration.
    const paperPoint = stickerLayer.localToWorld(new THREE.Vector3(0, 0, alcantaraBack));
    const backingPoint = activeAppliedSticker.localToWorld(new THREE.Vector3(0, 0, alcantaraBack));
    const paperNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(
      stickerLayer.getWorldQuaternion(new THREE.Quaternion()),
    );
    return backingPoint.sub(paperPoint).dot(paperNormal);
  }

  window.__viewer = {
    setLocale: (messages) => {
      viewerMessages = {
        ...messages,
        colours: { ...messages.colours },
        finishes: { ...messages.finishes },
        views: { ...messages.views },
        models: { ...messages.models },
      };
      Object.entries(viewerMessages.models).forEach(([key, label]) => {
        if (MACBOOK_LAYOUTS[key]) MACBOOK_LAYOUTS[key].label = label;
      });
      Object.entries(viewerMessages.views).forEach(([key, label]) => {
        if (VIEWS[key]) VIEWS[key].label = label;
      });
      renderer.domElement.setAttribute('aria-label', viewerMessages.canvasLabel);
      renderedFinishLayout = null;
      if (!loading.classList.contains('done')) loadingTitle.textContent = viewerMessages.preparingProduct;
      syncMaterialControls();
      syncLayoutControls();
      syncModeControls();
      hintText.textContent = appliedToMacBook
        ? viewerMessages.hintApplied
        : separated ? viewerMessages.hintSeparated : viewerMessages.hintAssembled;
      setRotating(rotating, false);
      if (captureMode) render();
    },
    setReducedMotion: (reduced) => {
      reducedMotion = Boolean(reduced);
      controls.enableDamping = !captureMode && !reducedMotion;
      if (reducedMotion) {
        setRotating(false, false);
        if (transition) {
          camera.position.copy(transition.to);
          if (transition.targetTo) controls.target.copy(transition.targetTo);
          transition = null;
        }
        if (layerTransition) {
          const pending = layerTransition;
          layerTransition = null;
          layerProgress = pending.to;
          applyLayerSeparation(layerProgress, pending.rotationScale);
          pending.resolve(true);
        }
        controls.update();
      }
      syncModeControls();
      render();
    },
    setLayout: (key) => setLayout(key),
    setView: (name) => goToView(name, true),
    refit: () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      if (width !== lastStageWidth || height !== lastStageHeight || Math.abs(stageCardOffsetX() - stageOffsetTarget) >= 0.1) {
        applyStageSize(width, height);
      }
      const expanded = viewerRoot.classList.contains('is-stage-expanded');
      if (currentView) {
        transition = null;
        camera.position.copy(positionForView(currentView));
        controls.target.copy(TARGET);
        controls.update();
      } else if (expanded !== lastFitExpanded) {
        transition = null;
        const fromDistance = camera.position.distanceTo(controls.target);
        const toDistance = THREE.MathUtils.clamp(fromDistance * (expanded ? 1 / 1.3 : 1.3), controls.minDistance, controls.maxDistance);
        if (reducedMotion) {
          customFitZoom = null;
          const offset = camera.position.clone().sub(controls.target);
          if (offset.lengthSq() > 1e-8) camera.position.copy(controls.target).addScaledVector(offset.normalize(), toDistance);
          controls.update();
        } else {
          customFitZoom = { fromDistance, toDistance, start: performance.now(), duration: 440 };
        }
      }
      lastFitExpanded = expanded;
      render();
    },
    setSeparated: (value = true) => setSeparated(value, true),
    setApplied: (value = true, returnToSeparated = false) => setApplied(value, returnToSeparated),
    setStage: (destination) => setStage(destination),
    pauseApplication: (paused = true) => {
      if (!applicationTransition) return false;
      applicationTransition.paused = Boolean(paused);
      applicationTransition.lastFrame = performance.now();
      if (paused) render();
      return true;
    },
    setMacbookFinish: (finish) => setMacbookFinish(finish),
    setAlcantaraColour: (colour) => {
      if (!ALCANTARA_COLOURS[colour]) return;
      materialState.alcantaraColor = colour;
      applyMaterialSettings();
      syncMaterialControls();
      window.dispatchEvent(new CustomEvent('alcantara-colour-change', { detail: materialState.alcantaraColor }));
    },
    getAppliedAlcantaraScreenPoint: (x = -PRODUCT.width * 0.29, y = -PRODUCT.height * 0.26) => {
      const surface = activeAppliedSticker?.userData.surfaceLinks[0]?.[1];
      if (!appliedToMacBook || !surface) return null;
      const point = new THREE.Vector3(Number(x), Number(y), 0);
      surface.localToWorld(point);
      point.project(camera);
      const bounds = renderer.domElement.getBoundingClientRect();
      return {
        x: bounds.left + (point.x * 0.5 + 0.5) * bounds.width,
        y: bounds.top + (-point.y * 0.5 + 0.5) * bounds.height,
        depth: point.z,
      };
    },
    toggleLayers: () => setStage(separated ? 'assembled' : 'separated'),
    setLayerProgress: (value) => {
      layerTransition = null;
      layerProgress = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
      applyLayerSeparation(layerProgress);
      render();
    },
    focusFibres: () => focusFibres(true),
    setMaterial: (values) => {
      Object.assign(materialState, values);
      applyMaterialSettings();
      syncMaterialControls();
    },
    setSuspended: (value = true) => {
      uiSuspended = Boolean(value);
      if (!uiSuspended) {
        clock.getDelta();
        renderer.shadowMap.needsUpdate = true;
        sceneDirty = true;
      }
    },
    zoom,
    getStats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      fps: Math.round(1 / Math.max(frameEMA, 0.001)),
      pixelRatio: renderer.getPixelRatio(),
      view: currentView,
      layout: activeLayoutKey,
      cachedLayouts: panelCache.size,
      lastLayoutSwitchMs,
      layoutLabel: MACBOOK_LAYOUTS[activeLayoutKey].label,
      appliedToMacBook,
      appliedBusy,
      productStage: currentProductStage(),
      stageIntent,
      applicationAnimating: Boolean(applicationTransition),
      applicationAnimationProgress: applicationTransition?.progress ?? null,
      applicationAnimationDestination: applicationTransition ? (applicationTransition.destination ? 'applied' : 'removed') : null,
      applicationAnimationStage: applicationTransition?.stage ?? null,
      applicationReturnToSeparated: applicationTransition?.returnToSeparated ?? false,
      appliedPaperBackingClearance: appliedPaperBackingClearance(),
      appliedStickerLift: appliedToMacBook && activeAppliedSticker
        ? activeAppliedSticker.position.y - (activeAppliedSticker.userData.restY ?? 0)
        : 0,
      productVisible: product.visible,
      productPosition: product.position.toArray(),
      boardScreenPosition: projectedScreenPosition(sololitLayer),
      macbookScreenPosition: projectedScreenPosition(macbookPlacement),
      sololitLaserFacing: sololitLaserFacing(),
      cameraSideZ: camera.position.z - controls.target.z,
      macbookPosition: macbookPlacement.position.toArray(),
      macbookModel: appliedToMacBook ? activeMacbook?.root.name ?? null : null,
      macbookFinish: appliedToMacBook ? activeMacbook?.finish ?? null : null,
      selectedMacbookFinish: selectedMacbookFinishes.get(activeLayoutKey),
      availableMacbookFinishes: [...MACBOOK_LAYOUTS[activeLayoutKey].finishOrder],
      cachedMacbookFinishes: resolvedMacbooks.size,
      macbookCacheLimit: MACBOOK_CACHE_LIMIT,
      lastMacbookFinishSwitchMs,
      macbookBlackEnclosureMaterialCount: appliedToMacBook ? activeMacbook?.blackEnclosureMaterialCount ?? 0 : 0,
      macbookBlackEnclosureColours: appliedToMacBook ? activeMacbook?.blackEnclosureColours ?? [] : [],
      gpuPrograms: renderer.info.programs.length,
      macbookDeck: appliedToMacBook && activeMacbook ? {
        y: activeMacbook.deckY,
        width: activeMacbook.deckWidth,
        depth: activeMacbook.deckDepth,
        min: activeMacbook.deckMin,
        max: activeMacbook.deckMax,
      } : null,
      appliedStickerPieces: appliedToMacBook ? activeAppliedSticker?.userData.surfaceLinks.length ?? 0 : 0,
      appliedPaperIncluded: appliedToMacBook ? activeAppliedSticker?.userData.paperIncluded ?? null : false,
      appliedSololitIncluded: appliedToMacBook ? activeAppliedSticker?.userData.sololitIncluded ?? null : false,
      appliedLayerNames: appliedToMacBook ? activeAppliedSticker?.children.map((child) => child.name) ?? [] : [],
      appliedStickerAttached: appliedToMacBook ? activeAppliedSticker?.parent === scene : false,
      appliedStickerReusesStandalone: appliedToMacBook
        ? activeAppliedSticker === panelCache.get(activeLayoutKey)?.alcantaraLayer
        : false,
      standaloneAlcantaraAttached: !appliedToMacBook
        ? panelCache.get(activeLayoutKey)?.alcantaraLayer.parent === stickerLayer
        : false,
      productRotation: product.rotation.toArray().slice(0, 3),
      sololitRotation: sololitLayer.rotation.toArray().slice(0, 3),
      appliedAlcantaraPosition: appliedToMacBook && activeAppliedSticker
        ? activeAppliedSticker.position.toArray()
        : null,
      appliedAlcantaraQuaternion: appliedToMacBook && activeAppliedSticker
        ? activeAppliedSticker.quaternion.toArray()
        : null,
      macbookRootAttached: appliedToMacBook ? activeMacbook?.root.parent === macbookPlacement : false,
      dxfSource: boardOutline.source,
      outlinePoints: boardOutline.outer.length,
      layoutLaserTexture: MACBOOK_LAYOUTS[activeLayoutKey].laser,
      distance: camera.position.distanceTo(controls.target),
      cameraPosition: camera.position.toArray(),
      cameraTarget: controls.target.toArray(),
      rotating,
      separated,
      layerProgress,
      alcantaraFibres: activeFibreCount(),
      alcantaraFibreCapacity: fibreCount,
      fibresVisible: appliedToMacBook
        ? activeAppliedSticker?.userData.fibreLinks.some(([, mesh]) => mesh.visible) ?? false
        : fibreSystems.some((system) => system.mesh.visible),
      fibreShadows: materialState.fibreShadows,
      alcantaraColor: materialState.alcantaraColor,
      alcantaraTint: alcantaraSurfaces[0] ? alcantaraSurfaces[0].material.color.toArray() : null,
      fibreWidthScale: fibreParameterUniforms.fibreWidthScale.value,
      fibreLengthScale: fibreParameterUniforms.fibreLengthScale.value,
      brushRadiusMm: materialState.brushRadiusMm,
      darkeningIntensity: napResponseUniforms.napDarkeningIntensity.value,
      whiteningIntensity: napResponseUniforms.napWhiteningIntensity.value,
      appliedNapDarkeningGain: napResponseUniforms.napDarkeningGain.value,
      appliedNapWhiteningGain: napResponseUniforms.napWhiteningGain.value,
      alcantaraDepthMap: alcantaraSurfaces.length ? {
        enabled: materialState.depthEnabled,
        micrometers: materialState.depthMicrometers,
        displacementScale: alcantaraSurfaces[0].material.displacementScale,
        displacementBias: alcantaraSurfaces[0].material.displacementBias,
        bumpScale: alcantaraSurfaces[0].material.bumpScale,
        vertices: alcantaraSurfaces.reduce((sum, surface) => sum + surface.geometry.attributes.position.count, 0),
        triangles: alcantaraSurfaces.reduce((sum, surface) => sum + (surface.geometry.index?.count ?? surface.geometry.attributes.position.count) / 3, 0),
      } : null,
      brushedFibres,
      napDrawingActive: fibreInteractionDirty,
      fibreInspection: viewerRoot.classList.contains('macro-view'),
      stickerPieces: alcantaraSurfaces.length,
      stickerCutouts: (boardOutline.stickerPieces ?? [{ holes: boardOutline.adhesiveRegions }])
        .reduce((sum, piece) => sum + piece.holes.length, 0),
      stickerRotation: stickerLayer.rotation.toArray().slice(0, 3),
      millimetres: { width: boardOutline.width, height: boardOutline.height, sololit: 3, alcantara: 0.4, paper: 0.14, total: 3.54 },
      sceneDimensions: { width: PRODUCT.width, height: PRODUCT.height, depth: PRODUCT.totalDepth },
      groundY,
      sololitPosition: sololitLayer.position.toArray(),
      stickerPosition: stickerLayer.position.toArray(),
    }),
  };
}

function createShapeFromDxfPoints(points) {
  const shape = new THREE.Shape();
  const scale = PRODUCT.width / boardOutline.width;
  points.forEach(([x, y], index) => {
    const px = (x - boardOutline.width / 2) * scale;
    const py = (y - boardOutline.height / 2) * scale;
    if (index === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  });
  shape.closePath();
  return shape;
}

function createDxfShape() {
  return createShapeFromDxfPoints(boardOutline.outer);
}

function createDxfStickerShapes() {
  const pieces = boardOutline.stickerPieces ?? [{
    outer: boardOutline.outer,
    holes: boardOutline.adhesiveRegions,
  }];
  const scale = PRODUCT.width / boardOutline.width;
  return pieces.map((piece) => {
    const shape = createShapeFromDxfPoints(piece.outer);
    piece.holes.forEach((points) => {
      const hole = new THREE.Path();
      points.forEach(([x, y], index) => {
        const px = (x - boardOutline.width / 2) * scale;
        const py = (y - boardOutline.height / 2) * scale;
        if (index === 0) hole.moveTo(px, py);
        else hole.lineTo(px, py);
      });
      hole.closePath();
      shape.holes.push(hole);
    });
    return shape;
  });
}

function createSeededRandom(seed) {
  let value = seed >>> 0;
  const random = () => {
    value += 0x6D2B79F5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
  random.skip = (count) => {
    // Rejected x/y pairs have no visible effect. The precomputed mask lets us
    // advance the exact integer state directly instead of evaluating them.
    value += count * 0x6D2B79F5;
  };
  return random;
}

async function loadFibreMask(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load fibre acceptance mask: ${response.status}`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const columns = view.getUint32(4, true);
  const rows = view.getUint32(8, true);
  const fibresPerChunk = view.getUint32(12, true);
  const sectorCount = view.getUint32(16, true);
  if (magic !== 0x314D4641 || columns !== 4 || rows !== 3
    || fibresPerChunk !== FIBRE_CAPACITY / 12 || sectorCount !== columns * rows) {
    throw new Error('Invalid or incompatible fibre acceptance mask.');
  }
  const sectors = [];
  for (let index = 0; index < sectorCount; index += 1) {
    const entry = 20 + index * 16;
    const attempts = view.getUint32(entry, true);
    const accepted = view.getUint32(entry + 4, true);
    const wordCount = view.getUint32(entry + 8, true);
    const byteOffset = view.getUint32(entry + 12, true);
    if (accepted !== fibresPerChunk || wordCount !== Math.ceil(attempts / 32)
      || byteOffset % 4 !== 0 || byteOffset + wordCount * 4 > buffer.byteLength) {
      throw new Error(`Invalid fibre acceptance sector ${index + 1}.`);
    }
    sectors.push({
      attempts,
      accepted,
      words: new Uint32Array(buffer, byteOffset, wordCount),
    });
  }
  return { columns, rows, fibresPerChunk, sectors };
}

function createFibreNormalField() {
  const width = 1024;
  const height = Math.round(width * PRODUCT.height / PRODUCT.width);
  const pixels = new Uint8Array(width * height * 4);
  const directions = new Float32Array(width * height * 2);
  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = 128;
    pixels[index + 1] = 128;
    pixels[index + 2] = 255;
    pixels[index + 3] = 255;
  }
  const cleanPixels = new Uint8Array(pixels);
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = 'Physical direction of the microscopic Alcantara under-pile';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  function encodeNormal(pixelOffset, bendX, bendY) {
    // A laid-over microscopic strand presents a tilted physical facet. The
    // normal—not albedo, colour or roughness—changes with the shared bend field.
    const tilt = 0.9;
    const inverseLength = 1 / Math.sqrt(1 + tilt * tilt * (bendX * bendX + bendY * bendY));
    pixels[pixelOffset] = Math.round(255 * (0.5 + 0.5 * bendX * tilt * inverseLength));
    pixels[pixelOffset + 1] = Math.round(255 * (0.5 + 0.5 * bendY * tilt * inverseLength));
    pixels[pixelOffset + 2] = Math.round(255 * (0.5 + 0.5 * inverseLength));
  }

  return {
    texture,
    reset() {
      directions.fill(0);
      pixels.set(cleanPixels);
      texture.needsUpdate = true;
    },
    stroke(start, end, directionX, directionY, radius) {
      const toPixelX = (x) => (x / PRODUCT.width + 0.5) * width;
      const toPixelY = (y) => (y / PRODUCT.height + 0.5) * height;
      const segmentX = end.x - start.x;
      const segmentY = end.y - start.y;
      const lengthSquared = segmentX * segmentX + segmentY * segmentY;
      const minX = Math.max(0, Math.floor(toPixelX(Math.min(start.x, end.x) - radius)) - 1);
      const maxX = Math.min(width - 1, Math.ceil(toPixelX(Math.max(start.x, end.x) + radius)) + 1);
      const minY = Math.max(0, Math.floor(toPixelY(Math.min(start.y, end.y) - radius)) - 1);
      const maxY = Math.min(height - 1, Math.ceil(toPixelY(Math.max(start.y, end.y) + radius)) + 1);
      const radiusSquared = radius * radius;
      for (let row = minY; row <= maxY; row += 1) {
        const y = ((row + 0.5) / height - 0.5) * PRODUCT.height;
        for (let column = minX; column <= maxX; column += 1) {
          const x = ((column + 0.5) / width - 0.5) * PRODUCT.width;
          const t = THREE.MathUtils.clamp(((x - start.x) * segmentX + (y - start.y) * segmentY) / lengthSquared, 0, 1);
          const dx = x - (start.x + segmentX * t);
          const dy = y - (start.y + segmentY * t);
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared > radiusSquared) continue;
          const radial = 1 - Math.sqrt(distanceSquared) / radius;
          const falloff = radial * radial * (3 - 2 * radial);
          const blend = falloff * 0.84;
          const texel = row * width + column;
          const directionOffset = texel * 2;
          const bendX = THREE.MathUtils.lerp(directions[directionOffset], directionX, blend);
          const bendY = THREE.MathUtils.lerp(directions[directionOffset + 1], directionY, blend);
          directions[directionOffset] = bendX;
          directions[directionOffset + 1] = bendY;
          encodeNormal(texel * 4, bendX, bendY);
        }
      }
      texture.needsUpdate = true;
    },
  };
}

function injectFibreDeformation(shader, correctNormals, parameterUniforms, responseUniforms) {
  shader.uniforms.fibreWidthScale = parameterUniforms.fibreWidthScale;
  shader.uniforms.fibreLengthScale = parameterUniforms.fibreLengthScale;
  shader.vertexShader = `attribute vec2 instanceBend;\nuniform float fibreWidthScale;\nuniform float fibreLengthScale;\n${shader.vertexShader}`;
  if (correctNormals) {
    shader.vertexShader = `
      attribute vec3 fibreTangent;
      attribute vec4 instanceRestQuaternion;
      varying vec3 vFibreTangent;
      varying vec3 vRestFibreTangent;
      vec3 fibreRotateRest(vec3 value, vec4 quaternion) {
        return value + 2.0 * cross(quaternion.xyz, cross(quaternion.xyz, value) + quaternion.w * value);
      }
      ${shader.vertexShader}
    `;
    shader.uniforms.fibreKeyDirection = { value: STUDIO_KEY_DIRECTION };
    shader.uniforms.napDarkeningIntensity = responseUniforms.napDarkeningIntensity;
    shader.uniforms.napWhiteningIntensity = responseUniforms.napWhiteningIntensity;
    shader.uniforms.napDarkeningGain = responseUniforms.napDarkeningGain;
    shader.uniforms.napWhiteningGain = responseUniforms.napWhiteningGain;
    shader.fragmentShader = `
      varying vec3 vFibreTangent;
      varying vec3 vRestFibreTangent;
      uniform vec3 fibreKeyDirection;
      uniform float napDarkeningIntensity;
      uniform float napWhiteningIntensity;
      uniform float napDarkeningGain;
      uniform float napWhiteningGain;
      ${shader.fragmentShader}
    `;
    // Kajiya–Kay strand scattering from the shadow-casting key light follows
    // the actual bent axis. Neutral fill retains the ordinary surface response,
    // so opposite nap angles keep their directional dark/light separation.
    const fibrePhysicalLighting = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `
      vec3 fibreKeyView = normalize((viewMatrix * vec4(fibreKeyDirection, 0.0)).xyz);
      if (dot(directLight.direction, fibreKeyView) > 0.999) {
        vec3 fibreT = normalize(vFibreTangent);
        float fibreDotTL = dot(fibreT, directLight.direction);
        float fibreSinTL = sqrt(max(1.0 - fibreDotTL * fibreDotTL, 0.0));
        float fibreDiffuse = 0.10 + 1.35 * fibreSinTL;
        vec3 restFibreT = normalize(vRestFibreTangent);
        float restFibreDotTL = dot(restFibreT, directLight.direction);
        float restFibreSinTL = sqrt(max(1.0 - restFibreDotTL * restFibreDotTL, 0.0));
        float restFibreDiffuse = 0.10 + 1.35 * restFibreSinTL;
        float fibreResponseDelta = fibreDiffuse - restFibreDiffuse;
        float fibreResponseIntensity = fibreResponseDelta < 0.0
          ? napDarkeningIntensity * napDarkeningGain
          : napWhiteningIntensity * napWhiteningGain;
        float adjustedFibreDiffuse = max(restFibreDiffuse + fibreResponseDelta * fibreResponseIntensity, 0.02);
        reflectedLight.directDiffuse += directLight.color * adjustedFibreDiffuse * BRDF_Lambert(material.diffuseColor);
      } else {
        reflectedLight.directDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
      }
      `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_pars_fragment>',
      fibrePhysicalLighting,
    );
    // Apply the same non-uniform size controls to the normal and tangent as to
    // the strand vertices; the custom depth pass receives the identical scale.
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      objectNormal.xy /= max(fibreWidthScale, 0.001);
      objectNormal.z /= max(fibreLengthScale, 0.001);
      objectNormal = normalize(objectNormal);
    `);
    const normalChunk = THREE.ShaderChunk.defaultnormal_vertex.replace(
      'transformedNormal = normalMatrix * transformedNormal;',
      `
      #ifdef USE_INSTANCING
        float normalPileT = clamp(position.z, 0.0, 1.0);
        vec3 normalPileAxis = instanceMatrix[2].xyz * fibreLengthScale;
        float normalPileHeight = max(length(normalPileAxis), 0.00001);
        float normalPileReach = normalPileHeight * 1.65;
        float normalBendSquared = dot(instanceBend, instanceBend);
        // t is the undeformed strand's local z. For the rigid, scaled
        // instance matrix M, dt/dp = column2(M) / |column2(M)|².
        vec3 normalPileGradient = normalPileAxis / max(dot(normalPileAxis, normalPileAxis), 0.0000000001);
        vec3 normalPileDerivative = vec3(
          instanceBend * (2.0 * normalPileReach * normalPileT),
          -0.64 * normalPileHeight * normalBendSquared * normalPileT
        );
        // The bend is p' = p + d(t). Apply the inverse transpose of its
        // Jacobian to the normal: n' = n - g dot(d, n) / (1 + g dot(d, n)).
        float normalPileDenominator = max(1.0 + dot(normalPileGradient, normalPileDerivative), 0.12);
        transformedNormal -= normalPileGradient * (dot(normalPileDerivative, transformedNormal) / normalPileDenominator);
        transformedNormal = normalize(transformedNormal);
        vec3 scaledFibreTangent = vec3(fibreTangent.xy * fibreWidthScale, fibreTangent.z * fibreLengthScale);
        vec3 deformedFibreTangent = normalize(mat3(instanceMatrix) * scaledFibreTangent + normalPileDerivative);
        vFibreTangent = normalize(mat3(modelViewMatrix) * deformedFibreTangent);
        float restShortening = max(1.0 - min(length(instanceBend), 1.0) * 0.1, 0.001);
        vec3 restFibreScale = vec3(
          length(instanceMatrix[0].xyz),
          length(instanceMatrix[1].xyz),
          length(instanceMatrix[2].xyz) / restShortening
        );
        vec3 restLocalTangent = scaledFibreTangent * restFibreScale;
        vec3 restWorldTangent = fibreRotateRest(restLocalTangent, instanceRestQuaternion);
        vRestFibreTangent = normalize(mat3(modelViewMatrix) * restWorldTangent);
      #endif
      transformedNormal = normalMatrix * transformedNormal;
      `,
    );
    shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>', normalChunk);
  }
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
    vec3 scaledFibrePosition = transformed;
    scaledFibrePosition.xy *= fibreWidthScale;
    scaledFibrePosition.z *= fibreLengthScale;
    vec4 mvPosition = vec4(scaledFibrePosition, 1.0);
    #ifdef USE_BATCHING
      mvPosition = batchingMatrix * mvPosition;
    #endif
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
      float pileT = clamp(position.z, 0.0, 1.0);
      float pileCurve = pileT * pileT;
      float pileHeight = max(length(instanceMatrix[2].xyz) * fibreLengthScale, 0.00001);
      float pileReach = pileHeight * 1.65;
      float bendSquared = dot(instanceBend, instanceBend);
      mvPosition.xy += instanceBend * pileCurve * pileReach;
      mvPosition.z -= pileHeight * 0.32 * bendSquared * pileCurve;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    gl_Position = projectionMatrix * mvPosition;
  `);
}

async function createAlcantaraFibres(parent, surfaceZ, alcantaraTexture, parameterUniforms, responseUniforms, acceptanceMask) {
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleCanvas.height = 512;
  const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
  sampleContext.drawImage(alcantaraTexture.image, 0, 0, 512, 512);
  const photographicGrain = sampleContext.getImageData(0, 0, 512, 512).data;
  function photographicShade(x, y) {
    let u = (x / PRODUCT.width + 0.5) * alcantaraTexture.repeat.x;
    let v = (y / PRODUCT.height + 0.5) * alcantaraTexture.repeat.y;
    u -= Math.floor(u);
    v -= Math.floor(v);
    const px = Math.min(511, Math.floor(u * 512));
    const py = Math.min(511, Math.floor((1 - v) * 512));
    const offset = (py * 512 + px) * 4;
    const luminance = photographicGrain[offset] * 0.2126
      + photographicGrain[offset + 1] * 0.7152
      + photographicGrain[offset + 2] * 0.0722;
    return THREE.MathUtils.clamp(luminance / 173.4, 0.74, 1.24);
  }

  // A tapered, curved triangular tube with real volume and four rings.
  // Denser, lower-polygon strands give the nap continuous coverage without
  // increasing the macro triangle budget. Colour remains photographically static.
  const ringCount = 4;
  const sides = 3;
  const positions = [];
  const tangents = [];
  const colours = [];
  const indices = [];
  for (let ring = 0; ring < ringCount; ring += 1) {
    const t = ring / (ringCount - 1);
    const centreX = 1.75 * t * t;
    const centreY = 0.32 * Math.sin(t * Math.PI);
    const radius = THREE.MathUtils.lerp(0.52, 0.08, Math.pow(t, 0.82));
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2 + ring * 0.16;
      positions.push(centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius, t);
      tangents.push(3.5 * t, 0.32 * Math.PI * Math.cos(t * Math.PI), 1);
      colours.push(1, 1, 1);
    }
  }
  for (let ring = 0; ring < ringCount - 1; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      const a = ring * sides + side;
      const b = ring * sides + next;
      const c = (ring + 1) * sides + side;
      const d = (ring + 1) * sides + next;
      indices.push(a, b, c, b, d, c);
    }
  }
  const tip = (ringCount - 1) * sides;
  for (let side = 1; side < sides - 1; side += 1) {
    indices.push(side + 1, side, 0, tip, tip + side, tip + side + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('fibreTangent', new THREE.Float32BufferAttribute(tangents, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xe7e9eb),
    sheenRoughness: 0.68,
    envMapIntensity: 0.14,
    specularIntensity: 0.10,
  });
  material.onBeforeCompile = (shader) => injectFibreDeformation(shader, true, parameterUniforms, responseUniforms);
  material.customProgramCacheKey = () => 'alcantara-directional-pile-v7';
  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = (shader) => injectFibreDeformation(shader, false, parameterUniforms, responseUniforms);
  depthMaterial.customProgramCacheKey = () => 'alcantara-directional-pile-depth-v6';
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  const { columns, rows, fibresPerChunk } = acceptanceMask;
  const systems = [];
  let total = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (row * columns + column > 0 && (row * columns + column) % 2 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const random = createSeededRandom(0xA1C47A + row * 7919 + column * 104729);
      const sectorGeometry = geometry.clone();
      const bendAttribute = new THREE.InstancedBufferAttribute(new Float32Array(fibresPerChunk * 2), 2);
      bendAttribute.setUsage(THREE.DynamicDrawUsage);
      sectorGeometry.setAttribute('instanceBend', bendAttribute);
      const restQuaternion = new THREE.InstancedBufferAttribute(new Float32Array(fibresPerChunk * 4), 4);
      sectorGeometry.setAttribute('instanceRestQuaternion', restQuaternion);
      const fibres = new THREE.InstancedMesh(sectorGeometry, material, fibresPerChunk);
      const minX = -PRODUCT.width / 2 + (column * PRODUCT.width) / columns;
      const maxX = minX + PRODUCT.width / columns;
      const minY = -PRODUCT.height / 2 + (row * PRODUCT.height) / rows;
      const maxY = minY + PRODUCT.height / rows;
      const base = {
        x: new Float32Array(fibresPerChunk), y: new Float32Array(fibresPerChunk), z: new Float32Array(fibresPerChunk),
        width: new Float32Array(fibresPerChunk), height: new Float32Array(fibresPerChunk),
        rx: new Float32Array(fibresPerChunk), ry: new Float32Array(fibresPerChunk), rz: new Float32Array(fibresPerChunk),
        shade: new Float32Array(fibresPerChunk), bendX: new Float32Array(fibresPerChunk), bendY: new Float32Array(fibresPerChunk),
      };
      const sectorMask = acceptanceMask.sectors[row * columns + column];
      let accepted = 0;
      let scanAttempt = 0;
      let consumedAttempts = 0;
      while (accepted < fibresPerChunk) {
        while (scanAttempt < sectorMask.attempts
          && (sectorMask.words[scanAttempt >>> 5] & (1 << (scanAttempt & 31))) === 0) {
          scanAttempt += 1;
        }
        if (scanAttempt >= sectorMask.attempts) {
          throw new Error(`Incomplete fibre mask in sector ${row + 1}:${column + 1}.`);
        }
        random.skip((scanAttempt - consumedAttempts) * 2);
        const x = THREE.MathUtils.lerp(minX, maxX, random());
        const y = THREE.MathUtils.lerp(minY, maxY, random());
        const width = THREE.MathUtils.lerp(0.0014, 0.0024, random());
        const height = THREE.MathUtils.lerp(0.006, 0.012, Math.pow(random(), 0.72));
        const rootZ = surfaceZ + random() * 0.00018;
        const rotationX = (random() - 0.5) * 0.28;
        const rotationY = (random() - 0.5) * 0.28;
        const naturalLay = 1.18 + 0.22 * Math.sin(x * 1.7 + y * 0.6) + 0.12 * Math.sin(y * 4.1 - x * 0.8);
        const rotationZ = naturalLay + (random() - 0.5) * 0.85;
        base.x[accepted] = x; base.y[accepted] = y; base.z[accepted] = rootZ;
        base.width[accepted] = width; base.height[accepted] = height;
        base.rx[accepted] = rotationX; base.ry[accepted] = rotationY; base.rz[accepted] = rotationZ;
        dummy.position.set(x, y, rootZ);
        dummy.rotation.set(rotationX, rotationY, rotationZ);
        dummy.scale.set(width, width, height);
        dummy.updateMatrix();
        restQuaternion.setXYZW(accepted, dummy.quaternion.x, dummy.quaternion.y, dummy.quaternion.z, dummy.quaternion.w);
        fibres.setMatrixAt(accepted, dummy.matrix);
        const shade = photographicShade(x, y) * THREE.MathUtils.lerp(0.94, 1.06, random());
        base.shade[accepted] = shade;
        colour.setRGB(0.31 * shade, 0.322 * shade, 0.336 * shade);
        fibres.setColorAt(accepted, colour);
        accepted += 1;
        consumedAttempts = scanAttempt + 1;
        scanAttempt += 1;
      }
      fibres.count = accepted;
      fibres.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      fibres.instanceMatrix.needsUpdate = true;
      restQuaternion.needsUpdate = true;
      if (fibres.instanceColor) fibres.instanceColor.needsUpdate = true;
      fibres.name = `Curved volumetric Alcantara pile — sector ${row + 1}:${column + 1}`;
      fibres.raycast = () => {};
      fibres.visible = false;
      fibres.castShadow = true;
      fibres.receiveShadow = true;
      fibres.customDepthMaterial = depthMaterial;
      fibres.computeBoundingBox();
      fibres.computeBoundingSphere();
      // Include the maximum 400% length and lay-over displacement in culling.
      fibres.boundingBox.expandByScalar(0.16);
      fibres.boundingSphere.radius += 0.16;
      parent.add(fibres);
      systems.push({ ...base, mesh: fibres, bendAttribute, count: accepted, minX, maxX, minY, maxY });
      total += accepted;
    }
  }
  geometry.dispose();
  return { count: total, systems };
}

function createFaceGeometry(shape, width, height, displacementReady = false) {
  const baseGeometry = new THREE.ShapeGeometry(shape, 18);
  const geometry = displacementReady
    ? new TessellateModifier(0.075, 8).modify(baseGeometry)
    : baseGeometry;
  if (geometry !== baseGeometry) baseGeometry.dispose();
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setXY(index, (position.getX(index) + width / 2) / width, (position.getY(index) + height / 2) / height);
  }
  uv.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function addStudioLighting(scene) {
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0xd8cbbd, 0.62);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight(0xfff3e5, 2.8);
  key.name = 'Studio key';
  key.position.set(-3.8, 6.5, -3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4.5;
  key.shadow.camera.right = 4.5;
  key.shadow.camera.top = 4.5;
  key.shadow.camera.bottom = -4.5;
  key.shadow.camera.near = 0.25;
  key.shadow.camera.far = 18;
  key.shadow.normalBias = 0.00003;
  key.shadow.bias = -0.000002;
  key.shadow.radius = 1.25;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xf2f5ff, 0.82);
  fill.position.set(4.5, 4.8, 5.5);
  scene.add(fill);

  const bounce = new THREE.DirectionalLight(0xfff9ef, 0.25);
  bounce.position.set(0, -3, -2);
  scene.add(bounce);
  scene.add(key.target);
  return key;
}

function addStudioGround(scene) {
  const groundY = -PRODUCT.height / 2 - 0.02;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(120, 96).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
  );
  ground.name = 'Infinite white studio floor';
  ground.position.y = groundY;
  ground.receiveShadow = false;
  scene.add(ground);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: 0x665b50, opacity: 0.13, depthWrite: false }),
  );
  shadowPlane.name = 'Soft studio shadow receiver';
  shadowPlane.position.y = groundY + 0.001;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 4, 128, 128, 126);
  gradient.addColorStop(0, 'rgba(58,48,38,0.34)');
  gradient.addColorStop(0.35, 'rgba(58,48,38,0.16)');
  gradient.addColorStop(1, 'rgba(58,48,38,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.42, depthWrite: false }),
  );
  contact.name = 'Soft contact shadow';
  contact.position.set(0, groundY + 0.002, 0.08);
  scene.add(contact);
  return { groundY, ground, shadowPlane, contact };
}
