<template>
  <RouterView :key="network.generation" />
  <ConfirmHost />
  <ToastRegion />
  <NetworkNotice />
</template>

<script setup lang="ts">
import ConfirmHost from './components/ui/ConfirmHost.vue';
import NetworkNotice from './components/ui/NetworkNotice.vue';
import ToastRegion from './components/ui/ToastRegion.vue';
import { network } from './state/network.ts';
</script>
