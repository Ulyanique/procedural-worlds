/**
 * DOM overlay: the "New" button, the world name, the help lines and the GUI
 * mount point.
 *
 * Extracted from `Main`, which built the markup by string concatenation.
 */
export interface HudHandle {
  root: HTMLDivElement;
  nameElement: HTMLElement | null;
  newButton: HTMLButtonElement | null;
  destroy(): void;
}

export function createHud(seed: string, onNewWorld: () => void): HudHandle {
  const root = document.createElement('div');
  root.id = 'infoBoxHolder';

  const buttonHolder = document.createElement('div');
  buttonHolder.id = 'newPlanetButtonHolder';
  buttonHolder.className = 'text-center';
  const button = document.createElement('button');
  button.id = 'newPlanetButton';
  button.className = 'btn btn-primary';
  button.textContent = 'New';
  button.addEventListener('click', () => onNewWorld());
  buttonHolder.appendChild(button);
  root.appendChild(buttonHolder);

  const infoBox = document.createElement('div');
  infoBox.id = 'infoBox';

  const title = document.createElement('div');
  title.textContent = 'World';
  const nameElement = document.createElement('div');
  nameElement.id = 'planetName';
  nameElement.textContent = seed;

  const instructions = document.createElement('div');
  instructions.id = 'instructions';
  instructions.innerHTML = 'H - Show/Hide UI<br>SPACEBAR - New Planet';

  infoBox.append(title, nameElement, document.createElement('br'), instructions);
  root.appendChild(infoBox);

  const line = document.createElement('div');
  line.id = 'line';
  root.appendChild(line);

  document.body.appendChild(root);

  return {
    root,
    nameElement,
    newButton: button,
    destroy: () => root.remove(),
  };
}

/** Updates the world name shown in the HUD. */
export function updateWorldName(seed: string): void {
  const element = document.getElementById('planetName');
  if (element) element.textContent = seed;
}

/** Mounts the GUI panel inside the HUD container. */
export function mountGui(container: HTMLElement, guiElement: HTMLElement): void {
  container.appendChild(guiElement);
}
