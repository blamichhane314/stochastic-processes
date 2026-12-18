# Stochastic Processes

Three pages of animations on topics from stochastic processes. Each page states the mathematics in the notation of its source and then shows it in motion.

Open the site: https://blamichhane314.github.io/stochastic-processes/

| Page | Topic | Source |
|---|---|---|
| SIR example | A continuous-time Markov chain on the states S, I and R: one run of the chain, its eigenvectors, the cos and sin form of its distribution, and its jump chain | The standard theory of continuous-time Markov chains: generator, eigenvalues, stationary distributions |
| Edge exposure | A random graph revealed one pair of nodes at a time, and the edge exposure martingale of a function of the graph | Har-Peled, *Martingales*, Illinois CS574, Chapter 19; Valiant and Wootters, Stanford CS265, Lecture 16 |
| Opinion dynamics | The voter model on a graph, its martingale, and the time until all agents agree | Mossel and Tamuz, *Opinion Exchange Dynamics*, arXiv 1401.4770, Section 2.2 |

To run it on your own computer, start any static file server in this folder, for example `python3 -m http.server`, and open the address it prints. Nothing has to be built.

The pages use three.js and KaTeX and the fonts Geist, Geist Mono and Newsreader. Their licenses are in `lib/licenses`.
