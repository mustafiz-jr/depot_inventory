<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Enriqueta:wght@400;500;600;700&family=Open+Sans:ital,wght@0,300..800;1,300..800&family=Roboto:ital,wght@0,100..900;1,100..900&display=swap');

        * {
            font-family: "Enriqueta", serif;
        }
    </style>
    <title>Dashboard</title>

    {{-- Include React (Vite) --}}
    @viteReactRefresh
    @vite(['resources/js/app.jsx'])
</head>

<body class="antialiased bg-gray-100">


    {{-- React root element --}}
    <div id="app">

    </div>

</body>

</html>
