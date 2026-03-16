package fr.uga.miage.l3.exceptions.rest;

public class ClientEntityNotFoundRestException extends RuntimeException {
    public ClientEntityNotFoundRestException(String message) {
        super(message);
    }
}
