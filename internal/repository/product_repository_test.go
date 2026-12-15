package repository

import "testing"

func TestEscapeLikeTreatsWildcardCharactersLiterally(t *testing.T) {
	got := escapeLike(`50%_off\clear`)
	want := `50\%\_off\\clear`
	if got != want {
		t.Fatalf("escapeLike() = %q, want %q", got, want)
	}
}
