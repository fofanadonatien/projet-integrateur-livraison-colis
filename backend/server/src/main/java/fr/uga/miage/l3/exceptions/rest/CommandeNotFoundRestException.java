package fr.uga.miage.l3.exceptions.rest;

public class CommandeNotFoundRestException extends RuntimeException {
    public CommandeNotFoundRestException(String message) {
        super(message);
    }
}
