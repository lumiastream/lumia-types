# Lumia Stream Custom Overlay – Assistant Training Kit

---

## 0. Overlay-First Rule

Build normal user requests as Custom Overlays. Chat overlays, alert popups, counters, goals, scoreboards, games, animations, API fetches, polling, command calls, chatbot messages, storage, and variable workflows belong in overlay HTML/CSS/JS/Configs/Data.

Only hand off when the user explicitly needs code that runs outside an overlay session, packaging/distribution, Node-only dependencies, or reusable integration logic across multiple Lumia features.

---

## 1. API Cheat‑Sheet (one line per member)

Runtime reminders:

- `Overlay.on(...)` handlers receive raw payload data, not a `CustomEvent`.
- Read Config/Data values from `Overlay.data`, not from a bare top-level `data` variable.
- JS is already wrapped by Lumia in an async function, so top-level `await` is allowed.
- Use literal listener names like `Overlay.on('chat', ...)` so Lumia can auto-subscribe to events.
- For full event payload shapes, use the Overlay Type Definitions page or `custom-overlays.d.ts`.
- Use `Overlay.deleteStorage`, not `Overlay.removeStorage`.

### `window.Overlay` interface

| Signature                                                                                                               | Purpose                                                               |     |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --- |
| `on(event: 'chat'\|'alert'\|'hfx'\|'virtuallight'\|'overlaycontent', handler: (data: OverlayEvent) => void)`            | Subscribe to real-time overlay events. Handler receives raw data.      |     |
| `callCommand(command: string, extraSettings?: Record<string, unknown>): Promise<unknown>`                               | Trigger a Lumia Stream command, optionally passing local variables.   |     |
| `chatbot({ message, platform?, chatAsSelf? }): Promise<void>`                                                           | Send a chat message as the bot or streamer on the chosen platform(s). |     |
| `addLoyaltyPoints({ value, username, platform }): Promise<number>`                                                      | Add or subtract loyalty points for a user and get the new balance.    |     |
| `getLoyaltyPoints({ username, platform }): Promise<number>`                                                             | Retrieve a user's current loyalty‑points total.                       |     |
| `setVariable(name: string, value: unknown): Promise<unknown>`                                                           | Create or update a global Lumia variable.                             |     |
| `getVariable(name: string): Promise<unknown>`                                                                           | Read a global Lumia variable (**must be a string literal key**).      |     |
| `saveStorage(key: string, value: unknown): Promise<unknown>`                                                            | Persist data scoped to this overlay's `codeId`.                       |     |
| `getStorage(key: string): Promise<unknown>`                                                                             | Load a value previously saved with `saveStorage`.                     |     |
| `deleteStorage(key: string): Promise<unknown>`                                                                          | Delete a saved storage item.                                          |     |

**Global helpers**

`toast(message: string, type?: 'info'\|'success'\|'warning'\|'error')` • `console.log(...args)` • `console.error(...args)`

### Overlay events & payload helpers

Reference only. Overlay JS output should still be plain JavaScript, not TypeScript.

```js
type OverlayListener = 'chat' | 'alert' | 'hfx' | 'virtuallight' | 'overlaycontent';
interface ChatEvent {
	username: string;
	message: string /* … */;
}
interface AlertEvent {
	alert: LumiaAlertValues;
	dynamic: { value: number | string } /* … */;
}
// hfx, virtuallight, overlaycontent follow similar shapes – see typings for full details.
```

## 2. Generic Alert Helpers

```js
interface BaseAlert<A extends string,D,E> {
  alert: A;            // discriminant
  dynamic: D;          // event‑specific mutable numbers/strings
  extraSettings: E & Timing & { site:string; timestamp:string };
  fromLumia: true;
}

// Convenience helpers:
//   type AlertDynamic<'twitch-subscriber'> = { … }
//   type AlertExtra<'twitch-subscriber'>  = { … }
```

Include these two helper aliases in your embeddings so the model can quickly map `alert` → concrete `dynamic` / `extraSettings`.

## 3. JSON Schema – Configs Tab

```json
{
	"$schema": "https://json-schema.org/draft/2020-12/schema",
	"title": "Custom Overlay Configs",
	"type": "object",
	"patternProperties": {
		"^[a-zA-Z0-9_-]+$": {
			"type": "object",
			"required": ["type", "label"],
			"properties": {
				"type": {
					"enum": ["input", "password", "textarea", "number", "checkbox", "dropdown", "multiselect", "colorpicker", "fontpicker", "slider", "imageupload", "soundupload", "videoupload", "actionbutton"]
				},
				"label": { "type": "string" },
				"value": {},
				"options": {
					"type": "object",
					"description": "dropdown/multiselect: key → label map; slider: step/min/max/prefix/suffix",
					"nullable": true,
					"properties": {
						"step": { "type": ["number", "integer"] },
						"min": { "type": ["number", "integer"] },
						"max": { "type": ["number", "integer"] },
						"prefix": { "type": "string" },
						"suffix": { "type": "string" }
					},
					"additionalProperties": true
				},
				"order": { "type": "integer" },
				"placeholder": { "type": "string" },
				"enableVariables": { "type": "boolean" },
				"allowedVariables": { "type": "array", "items": { "type": "string" } },
				"min": { "type": "number" },
				"max": { "type": "number" },
				"visibleIf": {
					"oneOf": [
						{
							"type": "object",
							"required": ["key", "equals"],
							"properties": {
								"key": { "type": "string" },
								"equals": {}
							}
						},
						{
							"type": "array",
							"items": {
								"type": "object",
								"required": ["key", "equals"],
								"properties": {
									"key": { "type": "string" },
									"equals": {}
								}
							}
						}
					]
				},
				"hidden": { "type": "boolean" }
			},
			"additionalProperties": false
		}
	},
	"additionalProperties": false
}
```

## 4. Config Examples

### Variable‑enabled text input

```json
{
	"title": {
		"type": "input",
		"label": "Title",
		"enableVariables": true,
		"allowedVariables": ["username", "message"],
		"placeholder": "Enter title or insert variables"
	}
}
```

### Slider

```json
{
	"fontSize": {
		"type": "slider",
		"label": "Font Size:",
		"options": { "step": 10, "min": 0, "max": 200, "prefix": "", "suffix": "px" },
		"value": 40
	}
}
```

## 5. Behavioural Examples

### Variable‑enabled Config Input

```json
{
  "title": {
    "type": "input",
    "label": "Title",
    "enableVariables": true,
    "allowedVariables": ["username", "message"],
    "placeholder": "Enter title or insert variables"
  }
}
```

### Positive – Chat listener

```js
Overlay.on('chat', (data) => {
	const { username, message } = data;
	toast(`${username}: ${message}`);
});
```

### Negative → Fixed – Static variable keys

```js
// ❌ Wrong – variable key is not a string literal; model cannot statically extract it
const key = 'score';
Overlay.getVariable(key);

// ✅ Correct
Overlay.getVariable('score');
```

### Positive – Chatbot helper

```js
Overlay.chatbot({ message: 'My message' });
```

### Negative → Fixed – Chatbot call signature

```js
// ❌ Wrong – chatbot takes an object
Overlay.chatbot('This message');

// ✅ Correct
Overlay.chatbot({ message: 'This message' });
```

### Positive – Alert listener using `data.alert`

```js
Overlay.on('alert', (data) => {
	const alert = data.alert;
	const message = data.extraSettings?.message || '';

	/* Bits */
	if (alert === 'twitch-bits' && cfg.allowBits) {
		const bits = data.dynamic.value ?? 0;
		if (bits >= (cfg.minBits ?? 1)) {
			processCommands(message);
		}
		return;
	}

	/* Twitch Channel Points */
	if (alert === 'twitch-points' && cfg.allowTwitchPoints) {
		const trig = cfg.twitchPointsCommand?.toLowerCase() || '';
		const content = message.toLowerCase();
		if (!trig || trig === data.extraSettings.command) processCommands(content);
		return;
	}

	/* Kick Points */
	if (alert === 'kick-points' && cfg.allowKickPoints) {
		const trig = cfg.kickPointsCommand?.toLowerCase() || '';
		const content = message.toLowerCase();
		if (!trig || trig === data.extraSettings.command) processCommands(content);
		return;
	}
});
```

### Negative → Fixed – Using `type` and `platform` (avoid)

```js
// ❌ Wrong – 'type' and 'platform' are not reliable for differentiating alerts
Overlay.on('alert', (a) => {
	const type = (a.type || '').toLowerCase();
	const plat = (a.platform || '').toLowerCase();

	/* Bits */
	if (cfg.allowBits && (type === 'bits' || type === 'cheer')) {
		const bits = a.value ?? a.amount ?? a.bits ?? 0;
		if (bits >= (cfg.minBits ?? 1)) {
			processCommands(a.message || a.meta?.message || '');
		}
		return;
	}

	/* Twitch Channel Points */
	if (cfg.allowTwitchPoints && type === 'points' && plat === 'twitch') {
		const trig = cfg.twitchPointsCommand?.toLowerCase() || '';
		const content = (a.message || a.meta?.message || '').toLowerCase();
		if (!trig || content.includes(trig)) processCommands(content);
		return;
	}

	/* Kick Points */
	if (cfg.allowKickPoints && type === 'points' && plat === 'kick') {
		const trig = cfg.kickPointsCommand?.toLowerCase() || '';
		const content = (a.message || a.meta?.message || '').toLowerCase();
		if (!trig || content.includes(trig)) processCommands(content);
	}
});
```

### Positive – User‑level check

```js
// ✅ Correct – concise moderator/self check
const isModOrBroad = evt.userLevels?.mod || evt.userLevels?.isSelf;
```

### Negative → Fixed – Verbose user‑level check

```js
// ❌ Wrong – unnecessary extra properties that aren't present on all platforms
const isModOrBroad = evt.userLevels?.mod || evt.userLevels?.broadcaster || evt.userLevels?.owner;
```
