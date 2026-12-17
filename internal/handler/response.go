package handler

import (
	"encoding/json"
	"net/http"

	"inventory-api/internal/dto"
)

const MaxRequestBodyBytes int64 = 1 << 20

func WriteJSON(w http.ResponseWriter, status int, data any) {
	WriteJSONWithMeta(w, status, data, nil)
}

func WriteJSONWithMeta(w http.ResponseWriter, status int, data any, meta any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(dto.Envelope{Data: data, Meta: meta})
}

func WriteError(w http.ResponseWriter, status int, code, message string, details map[string]any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(dto.ErrorEnvelope{
		Error: dto.ErrorBody{Code: code, Message: message, Details: details},
	})
}
