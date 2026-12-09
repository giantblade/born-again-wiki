// Starlight's own components, as its Footer imports them (src/components/Footer.astro rebuilds that footer)
declare module 'virtual:starlight/components/*' {
	const Component: (props: Record<string, unknown>) => unknown;
	export default Component;
}
