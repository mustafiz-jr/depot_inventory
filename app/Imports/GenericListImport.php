<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class GenericListImport implements ToModel, WithHeadingRow
{
    protected string $modelClass;
    protected $user;
    protected string $listType;

    public function __construct(string $modelClass, $user, string $listType)
    {
        $this->modelClass = $modelClass;
        $this->user = $user;
        $this->listType = $listType;
    }

    public function model(array $row)
    {

        foreach ($row as $key => $value) {
            if (is_numeric($key) || empty(trim((string)$key))) {
                unset($row[$key]);
            }
        }

        // Remove system fields
        unset(
            $row['id'],
            $row['password'],
            $row['remember_token'],
            $row['email_verified_at'],
            $row['created_at'],
            $row['updated_at']
        );

        // Set depot_id automatically
        if ($this->listType !== 'roles') {

            unset($row['depot_id']);

            if (!$this->user->depot_id) {
                throw new \Exception('Authenticated user does not have a valid depot ID.');
            }

            $row['depot_id'] = $this->user->depot_id;
        }

        // Remove keys with null header
        $cleanRow = [];

        foreach ($row as $key => $value) {
            if (!empty($key)) {
                $cleanRow[$key] = $value;
            }
        }

        return new $this->modelClass($cleanRow);
    }
}
