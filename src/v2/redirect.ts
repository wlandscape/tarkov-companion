// Keep invite fragments client-side and avoid an extra history entry.
location.replace('../' + location.search + location.hash);
