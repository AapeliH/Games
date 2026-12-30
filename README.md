# 🎮 Games

A collection of small, lightweight web games and game-related projects.

The repository is intended as a home for simple games that can be played in a web browser, with an emphasis on mobile-friendly interfaces, minimal dependencies, and easy access.

## 🎲 Games

### Mouse Quest

**Location:** [mousequest/](mousequest/) — play at `mousequest/www/`

A retro side-scrolling action platformer starring a big-eared mouse that
fights with an ear spin until it finds a needle sword. Arrow keys move, `H`
jumps, `N` attacks. Levels are found by exploring an open-world overworld. Vanilla JS + Canvas, playable
in the browser and packaged for Android with Capacitor. Draft engine, still growing.

### FPL League Dashboard

**Location:** [FPL/](FPL/)

A Fantasy Premier League dashboard for viewing league standings and results in the browser.

### Chaos Space Marines — Army Creator

**Location:** [40k3rd/](40k3rd/)

A Warhammer 40,000 army creator tool for building Chaos Space Marines lists.

### 40k Damage Simulator

**Location:** [40ksim/](40ksim/)

A Monte Carlo damage calculator: enter a defending unit and attacking weapon profiles, simulate thousands of attack sequences, and see the distribution of models killed and damage dealt.

### 40calc — Damage Calculator

**Location:** [40calc/](40calc/)

A Monte Carlo damage calculator for Warhammer 40,000. Add attacking weapon
profiles and defending unit stats, then simulate how much damage the attacker
would deal and how many models they would kill, with a chart of the result
distribution. Packaged as a PWA with offline support.

### Yatzy Scorecard

**Location:** [yatzy/](yatzy/)

A Yatzy scorecard PWA supporting both standard Yatzy (5 dice) and Max Yatzy (6 dice), with up to 4 players, re-roll tracking, and offline support.

### HeroQuest Character Sheets PWA

**Location:** [HQ-PWA/](HQ-PWA/)

A HeroQuest character sheet tool packaged as a Progressive Web App with offline support.

### HeroQuest Character Sheets

**Location:** [HQ/](HQ/)

Character sheet tool for HeroQuest.

### TOW Score Card

**Location:** [TOWSC/](TOWSC/)

This is score card template for The Old World

## 📁 Repository Structure

```text
Games/
│
├── README.md
│
├── FPL/
│   ├── index.html
│   └── index2.html
│
├── 40k3rd/
│   ├── index.html
│   └── csm_data.json
│
├── 40ksim/
│   └── index.html
│
├── 40calc/
│   ├── index.html
│   ├── manifest.json
│   ├── sw.js
│   └── icon.svg
│
├── yatzy/
│   ├── index.html
│   ├── manifest.json
│   ├── sw.js
│   └── images/
│       └── icon.svg

├── HQ-PWA/
│   ├── index.html
│   ├── manifest.json
│   ├── sw.js
│   └── icon.svg
│
├── HQ/
│   └── index.html
│
└── TOWSC/
    └── index.html
```

Each game or project is kept in its own subfolder so that it can be developed, hosted, and maintained independently.

## 🌐 Web Games

The projects in this repository are designed to run directly in modern web browsers.

Where supported, games may also be installed as Progressive Web Apps and launched from a mobile device like a normal application.

## 🎯 Goals

The repository is primarily a playground for small web games and experiments.
And learning to vibe code games.

## 📄 License

Unless otherwise specified in an individual project, these games are intended for personal and experimental use.
