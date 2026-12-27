// The team's reservation page (team.html): one list per day. A page of its own, outside the website and its editor. The words are in desk-client.js, German and English.
import { staffNav } from './staff-nav.js';
export const deskView = `<div id="desk"><form id="d-login" hidden><h1 data-t="title"></h1><label><span data-t="password"></span><input type="password" id="d-pass" autocomplete="current-password" required></label><button class="btn" data-t="login"></button><p class="err" role="alert"></p></form>
<main id="d-app" hidden><header id="d-head"><h1 id="d-title"></h1>
<div class="day"><button type="button" class="sq" id="d-back" data-l="dayBack">‹</button><label><span class="hide" data-t="date"></span><input type="date" id="d-date"></label><button type="button" class="sq" id="d-next" data-l="dayNext">›</button><button type="button" class="plain" id="d-today" data-t="today"></button></div>
<button type="button" class="btn" id="d-add" data-t="add"></button></header>
<p id="d-off" class="bad" role="alert" hidden></p>
<div id="d-list"></div>
<footer id="d-more"><button type="button" class="plain" id="d-find" data-t="search"></button><button type="button" class="plain" id="d-asks"></button><button type="button" class="plain" id="d-stop" data-t="block"></button><button type="button" class="plain" id="d-rules" data-t="rules"></button><button type="button" class="plain" id="d-lang"></button></footer></main>
<main id="d-set" hidden></main>
<dialog id="d-sheet"></dialog><div id="d-toast" role="status"></div></div>`;
export const deskPage = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>Reservationen | Hyakai</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0B0B0B"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="stylesheet" href="staff-nav.css"><link rel="stylesheet" href="desk.css"></head><body>${staffNav('team')}${deskView}<script src="desk-client.js"></script></body></html>`;
