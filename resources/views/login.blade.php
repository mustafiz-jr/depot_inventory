<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Enriqueta:wght@400;500;600;700&family=Open+Sans:ital,wght@0,300..800;1,300..800&family=Roboto:ital,wght@0,100..900;1,100..900&display=swap');

        * {
            font-family: "Enriqueta", serif;
        }
    </style>
    <title>Login | Admin</title>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/Login.jsx'])
</head>

<body>
    <div id="login"></div>
</body>

</html>
