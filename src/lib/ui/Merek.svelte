<script lang="ts">
	import { ubin } from '../shared/merek.ts';
	let { s = 40 }: { s?: number } = $props();
	const isi = ubin();
</script>
<svg aria-hidden="true" width={s} height={s} viewBox="0 0 512 512" style="flex:none">{@html isi}</svg>
