<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import fallback from './assets/storefront-reference.png'

const images = ref([]), index = ref(1), moving = ref(true), drag = ref(0), touching = ref(false)
const slides = computed(() => images.value.length ? images.value : [{ image_url: fallback, title: '品质生活 · 智慧商圈，发现身边的好物' }])
const loop = computed(() => slides.value.length > 1 ? [slides.value.at(-1), ...slides.value, slides.value[0]] : slides.value)
const current = computed(() => (index.value - 1 + slides.value.length) % slides.value.length)
const viewport = ref(null)
let mounted = false, timer, startX = 0, startY = 0, direction = '', animating = false
function stop() { clearInterval(timer); timer = null }
function start() { stop(); if (mounted && slides.value.length > 1 && !document.hidden && !touching.value) timer = setInterval(() => move(1), 4000) }
function move(step) { if (animating || slides.value.length < 2) return; animating = true; moving.value = true; index.value += step }
async function transitionEnd() { if (!animating) return; if (index.value === 0 || index.value === slides.value.length + 1) { moving.value = false; index.value = index.value === 0 ? slides.value.length : 1; await nextTick(); viewport.value?.offsetWidth } animating = false }
function touchStart(e) { if (slides.value.length < 2 || animating) return; touching.value = true; stop(); startX = e.touches[0].clientX; startY = e.touches[0].clientY; direction = ''; drag.value = 0 }
function touchMove(e) { if (!touching.value) return; const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY; if (!direction && Math.max(Math.abs(dx), Math.abs(dy)) > 8) direction = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'horizontal' : 'vertical'; if (direction === 'horizontal') { if (e.cancelable) e.preventDefault(); moving.value = false; drag.value = dx } }
function touchEnd() { if (!touching.value) return; const distance = drag.value; touching.value = false; drag.value = 0; moving.value = true; if (direction === 'horizontal' && Math.abs(distance) > Math.min(60, (viewport.value?.clientWidth || 300) * .2)) move(distance < 0 ? 1 : -1); start() }
function select(i) { if (animating) return; moving.value = true; index.value = i + 1; start() }
function visibility() { if (document.hidden) stop(); else start() }
onMounted(async () => { mounted = true; document.addEventListener('visibilitychange', visibility); try { const response = await fetch('/api/banners'); if (response.ok) { const body = await response.json(); if (Array.isArray(body.data)) images.value = body.data } } catch {} start() })
onUnmounted(() => { mounted = false; stop(); document.removeEventListener('visibilitychange', visibility) })
</script>
<template>
  <section ref="viewport" class="banner-carousel" :class="{ fallback: !images.length }" aria-label="首页轮播" @touchstart.passive="touchStart" @touchmove="touchMove" @touchend="touchEnd" @touchcancel="touchEnd">
    <div class="banner-track" :class="{moving}" :style="{transform:`translateX(calc(${-100 * (slides.length > 1 ? index : 0)}% + ${drag}px))`}" @transitionend="transitionEnd">
      <img v-for="(slide, i) in loop" :key="i" :src="slide.image_url" :alt="slide.title || '首页轮播图片'" draggable="false">
    </div>
    <div v-if="slides.length > 1" class="banner-dots"><button v-for="(slide, i) in slides" :key="i" :class="{active:current===i}" :aria-label="`查看第 ${i+1} 张轮播图`" :aria-current="current===i ? 'true' : undefined" @click="select(i)"></button></div>
  </section>
</template>
<style scoped>
.banner-carousel{position:relative;overflow:hidden;aspect-ratio:2/1;border-radius:0 0 12px 12px;background:#eee;touch-action:pan-y}.banner-track{height:100%;display:flex;will-change:transform}.banner-carousel.fallback{aspect-ratio:900/258}.banner-carousel.fallback .banner-track img{height:auto;align-self:flex-start;transform:translateY(-5.721968%)}.banner-track.moving{transition:transform .35s ease}.banner-track img{flex:0 0 100%;width:100%;height:100%;object-fit:cover;user-select:none}.banner-dots{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:6px}.banner-dots button{border:0;padding:0;width:7px;height:7px;border-radius:8px;background:#ffffff99;box-shadow:0 1px 4px #0005}.banner-dots button.active{width:18px;background:white}
</style>
