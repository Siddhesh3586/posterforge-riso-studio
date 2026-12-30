/* PosterForge GSAP layer — press-run personality: hero posters slap onto
   the wall with rotation, panels feed in like paper through the drum.
   No-op if CDN fails / reduced motion. Never hides content via CSS. */
(function () {
  "use strict";
  if (!window.gsap) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

  gsap.from(".hero-copy > *", { y: 30, rotation: -0.6, opacity: 0, duration: .65, stagger: .09, ease: "back.out(1.7)" });
  gsap.from(".mp-a", { y: -70, rotation: -11, opacity: 0, duration: .8, ease: "back.out(1.5)", delay: .2 });
  gsap.from(".mp-b", { y: -60, rotation: 10, opacity: 0, duration: .8, ease: "back.out(1.5)", delay: .38 });
  gsap.from(".tape", { scaleX: 0, opacity: 0, duration: .4, stagger: .15, ease: "power3.out", delay: .75 });

  if (window.ScrollTrigger) {
    gsap.utils.toArray(".panel").forEach(function (el, i) {
      gsap.from(el, { y: 44, rotation: i % 2 ? 0.5 : -0.5, immediateRender: false, duration: .7, ease: "back.out(1.4)",
        scrollTrigger: { trigger: el, start: "top 92%" } });
    });
    gsap.from(".how-grid article", { y: 26, immediateRender: false, duration: .55, stagger: .1, ease: "power2.out",
      scrollTrigger: { trigger: ".how", start: "top 88%" } });
  }
})();
