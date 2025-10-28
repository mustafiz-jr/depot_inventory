<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Dashboard</title>

    {{-- Include React (Vite) --}}
    @viteReactRefresh
    @vite(['resources/js/app.jsx'])
</head>

<body class="antialiased bg-gray-100">
    {{-- React root element --}}
    <div id="app"></div>
</body>

</html>
